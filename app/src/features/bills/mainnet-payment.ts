import { UserFacingError } from '@/features/wallet/util/format-error'
import { fetchAddressLookupTable } from '@solana-program/address-lookup-table'
import { getAddMemoInstruction } from '@solana-program/memo'
import {
  ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
  getCloseAccountInstruction,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
} from '@solana-program/token'
import { AccountRole, address, type Address, getBase64Encoder, type Instruction, lamports } from '@solana/kit'
import { prepareWalletTransaction } from '@/features/wallet/util/execute-wallet-sign-and-send-transaction'
import { type Bill, toAtomic, units } from './bill'
import type { Quote } from './market'
import { type RankedToken, tokenAccount } from './ranking'

/** A Jupiter check that rules this token out for the payment. The pay screen marks the card as skipped. */
export class TokenExcludedError extends UserFacingError {}

const jupiter = 'https://api.jup.ag/swap/v1'
const slippageBps = 50
let nextRequestAt = 0

type JupiterQuote = {
  inputMint: string
  outputMint: string
  inAmount: string
  outAmount: string
  otherAmountThreshold: string
  swapMode: 'ExactIn' | 'ExactOut'
  priceImpactPct: string
  routePlan: unknown[]
}

type JupiterInstruction = {
  programId: string
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[]
  data: string
}

type SwapInstructions = {
  computeBudgetInstructions: JupiterInstruction[]
  setupInstructions: JupiterInstruction[]
  swapInstruction: JupiterInstruction
  cleanupInstruction: JupiterInstruction | null
  otherInstructions?: JupiterInstruction[]
  addressLookupTableAddresses: string[]
}

async function request(path: string, options?: RequestInit) {
  const scheduledAt = Math.max(Date.now(), nextRequestAt)
  nextRequestAt = scheduledAt + 2100
  if (scheduledAt > Date.now()) await new Promise<void>((resolve) => setTimeout(resolve, scheduledAt - Date.now()))
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10_000)
  try {
    const response = await fetch(jupiter + path, { ...options, signal: controller.signal })
    const json = await response.json()
    return { response, json }
  } finally {
    clearTimeout(timeout)
  }
}

async function getQuote(input: Address, output: Address, amount: bigint, mode: JupiterQuote['swapMode']) {
  const params = new URLSearchParams({
    inputMint: input,
    outputMint: output,
    amount: String(amount),
    swapMode: mode,
    slippageBps: String(slippageBps),
    maxAccounts: '48',
  })
  const { response, json } = await request('/quote?' + params)
  if (
    response.status === 400 &&
    (json.errorCode === 'COULD_NOT_FIND_ANY_ROUTE' || json.errorCode === 'NO_ROUTES_FOUND')
  )
    return null
  if (!response.ok) throw new UserFacingError('Jupiter could not quote this payment. Try again.')
  const quote = json as JupiterQuote
  if (!quote.routePlan?.length) return null
  if (
    quote.inputMint !== input ||
    quote.outputMint !== output ||
    quote.swapMode !== mode ||
    BigInt(mode === 'ExactOut' ? quote.outAmount : quote.inAmount) !== amount
  ) {
    throw new UserFacingError('Jupiter returned a quote for a different payment.')
  }
  // priceImpactPct is a fraction: a 200,000 SOL quote returned 0.0330 for a measured 3.36% price drop.
  const impact = Number(quote.priceImpactPct)
  if (!Number.isFinite(impact)) throw new UserFacingError('Jupiter did not report the price impact. Try again.')
  if (Math.abs(impact) > 0.01)
    throw new TokenExcludedError(`Jupiter price impact ${(Math.abs(impact) * 100).toFixed(1)}%, above 1%`)
  return quote
}

function decodeInstruction(item: JupiterInstruction, payer: Address): Instruction {
  return {
    programAddress: address(item.programId),
    accounts: item.accounts.map(({ pubkey, isSigner, isWritable }) => {
      if (isSigner && pubkey !== payer) throw new UserFacingError('Jupiter returned an unexpected signer.')
      const role = isSigner
        ? isWritable
          ? AccountRole.WRITABLE_SIGNER
          : AccountRole.READONLY_SIGNER
        : isWritable
          ? AccountRole.WRITABLE
          : AccountRole.READONLY
      return { address: address(pubkey), role }
    }),
    data: getBase64Encoder().encode(item.data),
  }
}

export async function prepareMainnetPayment(
  bill: Bill,
  preview: Quote,
  token: RankedToken,
  settleMint: Address,
  options: Pick<Parameters<typeof prepareWalletTransaction>[0], 'payer' | 'client' | 'getTransactionSigner'>,
) {
  const { payer, client } = options
  if (payer === bill.to || !token.eligible || !token.price)
    throw new UserFacingError('Select an eligible token from a different wallet.')
  const amount = toAtomic(preview.settlement, 6)
  const [destination, source, wrappedSol] = await Promise.all([
    tokenAccount(bill.to, settleMint),
    tokenAccount(payer, settleMint),
    token.native ? tokenAccount(payer, token.mint) : undefined,
  ])
  const [accounts, rent] = await Promise.all([
    client.rpc
      .getMultipleAccounts([destination, source, ...(wrappedSol ? [wrappedSol] : [])], {
        encoding: 'base64',
        commitment: 'confirmed',
      })
      .send(),
    client.rpc.getMinimumBalanceForRentExemption(165n).send(),
  ])

  let route: JupiterQuote | null = null
  const direct = token.mint === settleMint
  if (!direct) {
    route = await getQuote(token.mint, settleMint, amount, 'ExactOut')
    if (!route) {
      let input = toAtomic(preview.usd / token.price, token.decimals)
      const estimate = await getQuote(token.mint, settleMint, input, 'ExactIn')
      if (!estimate) throw new TokenExcludedError('Jupiter has no route for this token')
      const output = BigInt(estimate.outAmount)
      if (output <= 0n) throw new UserFacingError('Jupiter returned no settlement amount.')
      const minimum = output * BigInt(10_000 - slippageBps)
      input = (input * amount * 10_000n + minimum - 1n) / minimum
      for (let attempt = 0; attempt < 3 && input <= token.amount; attempt++) {
        const quote = await getQuote(token.mint, settleMint, input, 'ExactIn')
        const threshold = BigInt(quote?.otherAmountThreshold ?? '0')
        if (!quote || threshold <= 0n) break
        if (threshold >= amount) {
          route = quote
          break
        }
        // Reprice against the latest route with one basis point for rounding and quote movement.
        const denominator = threshold * 10_000n
        input = (input * amount * 10_001n + denominator - 1n) / denominator
      }
      if (!route) throw new UserFacingError('The swap minimum is below the bill amount. Review again.')
    }
  }

  const exactIn = route?.swapMode === 'ExactIn'
  const spent = route ? BigInt(route.inAmount) : amount
  const maxSpent = route?.swapMode === 'ExactOut' ? BigInt(route.otherAmountThreshold) : spent
  if (maxSpent > token.amount) throw new UserFacingError('The quoted payment exceeds your token balance.')
  let swaps: Instruction[] = []
  let compute: Instruction[] = []
  let lookups = {}
  let refundPayerDeposit = false
  if (route) {
    const { response, json } = await request('/swap-instructions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userPublicKey: payer,
        quoteResponse: route,
        destinationTokenAccount: exactIn ? source : destination,
        wrapAndUnwrapSol: token.native,
        // Without these, Jupiter sets a 1.4M compute unit limit and no priority fee, and busy mainnet can drop the
        // payment before it lands. The fee is capped at 0.0001 SOL and shows in the network fee before signing.
        dynamicComputeUnitLimit: true,
        prioritizationFeeLamports: {
          priorityLevelWithMaxLamports: { priorityLevel: 'veryHigh', maxLamports: 100_000 },
        },
      }),
    })
    if (!response.ok) throw new UserFacingError('Jupiter could not build this payment. Review it again.')
    const instructions = json as SwapInstructions
    compute = instructions.computeBudgetInstructions.map((item) => decodeInstruction(item, payer))
    let routeInstructions = [
      ...instructions.setupInstructions,
      ...(instructions.otherInstructions ?? []),
      instructions.swapInstruction,
      ...(instructions.cleanupInstruction ? [instructions.cleanupInstruction] : []),
    ]
    if (!exactIn) {
      const createsPayerOutput = (item: JupiterInstruction) =>
        item.programId === ASSOCIATED_TOKEN_PROGRAM_ADDRESS &&
        item.accounts[1]?.pubkey === source &&
        item.accounts[2]?.pubkey === payer &&
        item.accounts[3]?.pubkey === settleMint
      const usesPayerOutput = routeInstructions.some(
        (item) => !createsPayerOutput(item) && item.accounts.some((account) => account.pubkey === source),
      )
      if (usesPayerOutput) {
        refundPayerDeposit = !accounts.value[1] && routeInstructions.some(createsPayerOutput)
      } else {
        routeInstructions = routeInstructions.filter((item) => !createsPayerOutput(item))
      }
      if (
        !instructions.swapInstruction.accounts.some((account) => account.pubkey === destination && account.isWritable)
      ) {
        throw new UserFacingError('Jupiter could not direct this payment to the organizer.')
      }
    }
    swaps = routeInstructions.map((item) => decodeInstruction(item, payer))
    const tables = await Promise.all(
      instructions.addressLookupTableAddresses.map((key) => fetchAddressLookupTable(client.rpc, address(key))),
    )
    lookups = Object.fromEntries(tables.map((table) => [table.address, table.data.addresses]))
  }

  // ExactIn settles into the payer ATA so any excess stays with the payer.
  const deposits = [
    ...(!accounts.value[0] ? [{ label: `Organizer ${bill.settle} account deposit`, amount: rent }] : []),
    ...(exactIn && !accounts.value[1] ? [{ label: `Payer ${bill.settle} account deposit`, amount: rent }] : []),
    ...(refundPayerDeposit
      ? [{ label: `Payer ${bill.settle} account deposit (refunded in this payment)`, amount: rent }]
      : []),
    ...(wrappedSol && !accounts.value[2]
      ? [{ label: 'Wrapped SOL deposit (refunded in this payment)', amount: rent }]
      : []),
  ]
  const setupRent = deposits.reduce((total, deposit) => total + deposit.amount, 0n)
  const payment = await prepareWalletTransaction({
    ...options,
    amount: lamports(setupRent + (token.native ? maxSpent : 0n)),
    lookupTables: lookups,
    instructions: (signer) => [
      ...compute,
      getCreateAssociatedTokenIdempotentInstruction({
        payer: signer,
        ata: destination,
        owner: bill.to,
        mint: settleMint,
      }),
      ...(exactIn
        ? [
            getCreateAssociatedTokenIdempotentInstruction({
              payer: signer,
              ata: source,
              owner: payer,
              mint: settleMint,
            }),
          ]
        : []),
      ...swaps,
      ...(refundPayerDeposit
        ? [getCloseAccountInstruction({ account: source, destination: payer, owner: signer })]
        : []),
      ...(direct || exactIn
        ? [
            getTransferCheckedInstruction({
              source,
              destination,
              mint: settleMint,
              authority: signer,
              amount,
              decimals: 6,
            }),
          ]
        : []),
      getAddMemoInstruction({ memo: 'quits:' + bill.id }),
    ],
  })
  return {
    ...payment,
    pay: units(spent, token.decimals) + ' ' + token.label,
    maxPay: maxSpent > spent ? units(maxSpent, token.decimals) + ' ' + token.label : undefined,
    receives: units(amount, 6) + ' ' + bill.settle,
    payerAmount: (Number(spent) / 10 ** token.decimals) * token.price * (preview.payerAmount / preview.usd),
    deposits,
    priceFetchedAt: token.fetchedAt,
  }
}
