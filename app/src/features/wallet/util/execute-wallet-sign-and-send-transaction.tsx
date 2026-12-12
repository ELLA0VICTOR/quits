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
      (transactionMessage) => appendTransactionMessageInstructions(instructions(transactionSigner), transactionMessage),
    ),
    lookupTables,
  )

  assertIsTransactionMessageWithSingleSendingSigner(message)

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

  return {
    fee,
    async send() {
      const height = await client.rpc.getBlockHeight({ commitment: 'confirmed' }).send()
      if (height + 12n >= latestBlockhash.lastValidBlockHeight)
        throw new UserFacingError('The payment review expired. Review the payment again.')
      const signatureBytes = await signAndSendTransactionMessageWithSigners(message)
      const signature = getBase58Decoder().decode(signatureBytes)
      if (!signature)
        throw new UserFacingError('Transaction submitted but no signature was returned by the wallet adapter.')
      return signature
    },
  }
}
