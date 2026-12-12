export class UserFacingError extends Error {}

export function formatError(error: unknown, fallback = 'Could not complete the request. Try again.') {
  if (error instanceof UserFacingError) return error.message
  const details = typeof error === 'string' ? error : error instanceof Error ? error.message : ''
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
  if (code === 'ERROR_WALLET_NOT_FOUND' || /no compatible wallet|no installed wallet|wallet not found/i.test(details))
    return 'Install a Solana Mobile wallet, then try again.'
  if (
    ['-1', '-3', 'ERROR_ASSOCIATION_CANCELLED'].includes(code) ||
    /cancel|declined|rejected by user|not signed/i.test(details)
  )
    return 'The wallet declined or closed the request. Open the wallet to approve it when ready.'
  if (/insufficient funds|insufficient lamports|not enough SOL/i.test(details))
    return 'Your wallet needs more funds for this payment and its network fee.'
  if (/blockhash not found|blockhash expired|block height exceeded/i.test(details))
    return 'This payment review expired. Review the payment again.'
  return fallback
}
