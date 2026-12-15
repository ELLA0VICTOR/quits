import { UserFacingError } from '@/features/wallet/util/format-error'
import { Account } from '@wallet-ui/react-native-kit'
import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import {
  Address,
  appendTransactionMessageInstructions,
  assertIsTransactionMessageWithSingleSendingSigner,
  compileTransactionMessage,
  compressTransactionMessageUsingAddressLookupTables,
  createTransactionMessage,
  getBase58Decoder,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  type Instruction,
  type AddressesByLookupTableAddress,
  type Lamports,
  lamports,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
  type TransactionMessageBytesBase64,
  TransactionSendingSigner,
} from '@solana/kit'
import { getAddMemoInstruction } from '@solana-program/memo'
import { assertCanPayTransactionFee } from './assert-can-pay-transaction-fee'

export async function executeWalletSignAndSendTransaction({
  account,
  client,
  text,
  getTransactionSigner,
}: {
  account: Account
  client: SolanaClient
  text: string
  getTransactionSigner: (address: Address, minContextSlot: bigint) => TransactionSendingSigner
}) {
  const prepared = await prepareWalletTransaction({
    payer: account.address,
    client,
    getTransactionSigner,
    instructions: () => [getAddMemoInstruction({ memo: text })],
  })
  return prepared.send()
}

export async function prepareWalletTransaction({
  payer,
  client,
  getTransactionSigner,
  instructions,
  amount = lamports(0n),
  lookupTables = {},
}: {
  payer: Address
  client: SolanaClient
  getTransactionSigner: (address: Address, minContextSlot: bigint) => TransactionSendingSigner
  instructions: (signer: TransactionSendingSigner) => Instruction[]
  amount?: Lamports
  lookupTables?: AddressesByLookupTableAddress
}) {
  const build = async () => {
    const {
      context: { slot: minContextSlot },
      value: latestBlockhash,
    } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
    const transactionSigner = getTransactionSigner(payer, minContextSlot)
    const message = compressTransactionMessageUsingAddressLookupTables(
      pipe(
        createTransactionMessage({ version: 0 }),
        (transactionMessage) => setTransactionMessageFeePayerSigner(transactionSigner, transactionMessage),
        (transactionMessage) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, transactionMessage),
        (transactionMessage) =>
          appendTransactionMessageInstructions(instructions(transactionSigner), transactionMessage),
      ),
      lookupTables,
    )
    assertIsTransactionMessageWithSingleSendingSigner(message)
    return { message, transactionSigner, latestBlockhash }
  }
  const { message, transactionSigner } = await build()

  const encodedMessage = getCompiledTransactionMessageEncoder().encode(compileTransactionMessage(message))
  const [{ value: balance }, { value: fee }] = await Promise.all([
    client.rpc.getBalance(transactionSigner.address, { commitment: 'confirmed' }).send(),
    client.rpc
      .getFeeForMessage(getBase64Decoder().decode(encodedMessage) as TransactionMessageBytesBase64, {
        commitment: 'confirmed',
      })
      .send(),
  ])

  assertCanPayTransactionFee({ balance, fee })

  if (fee === null || balance < fee + amount) {
    throw new UserFacingError('Not enough SOL to cover the payment and network fee.')
  }

  // Set when the payment is sent: after this block height the transaction can no longer land.
  let validUntil: string | undefined
  return {
    fee,
    validUntil: () => validUntil,
    async send() {
      // Rebuild with a fresh blockhash at the moment of signing. A blockhash lasts about a minute, and the time spent
      // on the review sheet plus opening the wallet and approving can use most of that, so the network drops the
      // payment if the blockhash from the review is reused.
      const fresh = await build()
      validUntil = fresh.latestBlockhash.lastValidBlockHeight.toString()
      const signatureBytes = await signAndSendTransactionMessageWithSigners(fresh.message)
      const signature = getBase58Decoder().decode(signatureBytes)
      if (!signature)
        throw new UserFacingError('Transaction submitted but no signature was returned by the wallet adapter.')
      return signature
    },
  }
}
