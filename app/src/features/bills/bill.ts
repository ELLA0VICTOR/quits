import { UserFacingError } from '@/features/wallet/util/format-error'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { type Address, isAddress, lamports, type Lamports } from '@solana/kit'
import { fromByteArray, toByteArray } from 'react-native-quick-base64'

export type Settlement = 'SOL' | 'USDC' | 'SKR'

export type Bill = {
  v: 1
  id: string
  to: Address
  net: 'devnet' | 'mainnet'
  total: string
  cur: string
  n: number
  settle: Settlement
  note?: string
  issuedAt?: number
}

export type SavedBill = { bill: Bill; createdAt: number }

const billLink = /^quits:\/\/bill\?d=([A-Za-z0-9_-]{1,1024})$/
const storageKey = 'quits:devnet:bills'

function base64url(bytes: Uint8Array) {
  return fromByteArray(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function encodeBill(bill: Bill) {
  return 'quits://bill?d=' + base64url(new TextEncoder().encode(JSON.stringify(bill)))
}

export function decodeBill(link: string): Bill {
  const encoded = billLink.exec(link.trim())?.[1]
  if (!encoded) throw new UserFacingError('This is not a valid Quits bill link.')
  try {
    const base64 = encoded
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(encoded.length / 4) * 4, '=')
    return validateBill(JSON.parse(new TextDecoder().decode(toByteArray(base64))))
  } catch {
    throw new UserFacingError('This bill link is invalid or uses an unsupported network.')
  }
}

export function validateBill(value: Partial<Bill> | undefined): Bill {
  if (
    value?.v !== 1 ||
    typeof value.id !== 'string' ||
    !/^[A-Za-z0-9_-]{8}$/.test(value.id) ||
    typeof value.to !== 'string' ||
    !isAddress(value.to) ||
    (value.net !== 'devnet' && value.net !== 'mainnet') ||
    (value.net === 'devnet' ? value.settle !== 'SOL' : value.settle !== 'USDC' && value.settle !== 'SKR') ||
    typeof value.total !== 'string' ||
    !/^\d{1,10}(\.\d{1,6})?$/.test(value.total) ||
    Number(value.total) <= 0 ||
    typeof value.cur !== 'string' ||
    !/^[a-z]{2,8}$/.test(value.cur) ||
    typeof value.n !== 'number' ||
    !Number.isInteger(value.n) ||
    value.n < 2 ||
    value.n > 20 ||
    (value.note !== undefined && (typeof value.note !== 'string' || value.note.length > 40)) ||
    (value.issuedAt !== undefined &&
      (!Number.isSafeInteger(value.issuedAt) || value.issuedAt <= 0 || value.issuedAt > Date.now() + 300_000))
  ) {
    throw new UserFacingError(
      'Use a positive total, a supported currency, 2 to 20 people, and a note of up to 40 characters.',
    )
  }
  return {
    v: 1,
    id: value.id,
    to: value.to,
    net: value.net,
    total: value.total,
    cur: value.cur,
    n: value.n,
    settle: value.settle!,
    note: value.note,
    issuedAt: value.issuedAt,
  }
}

export function makeBill(fields: Pick<Bill, 'to' | 'total' | 'cur' | 'n' | 'note' | 'net' | 'settle'>): Bill {
  const id = base64url(crypto.getRandomValues(new Uint8Array(6)))
  return validateBill({ ...fields, v: 1, id, issuedAt: Date.now() })
}

export async function readBills(): Promise<SavedBill[]> {
  const saved = await AsyncStorage.getItem(storageKey)
  return saved ? JSON.parse(saved) : []
}

export async function saveBill(bill: Bill) {
  const bills = await readBills()
  await AsyncStorage.setItem(storageKey, JSON.stringify([{ bill, createdAt: Date.now() }, ...bills]))
}

export function money(value: number, currency: string) {
  if (/^[a-z]{3}$/.test(currency)) {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.toUpperCase() }).format(value)
  }
  return value.toLocaleString(undefined, { maximumFractionDigits: 8 }) + ' ' + currency.toUpperCase()
}

export function sol(value: bigint) {
  return units(value, 9) + ' SOL'
}

export function units(value: bigint, decimals: number) {
  const base = 10n ** BigInt(decimals)
  const whole = value / base
  const remainder = (value % base).toString().padStart(decimals, '0').replace(/0+$/, '')
  return whole.toString() + (remainder ? '.' + remainder : '')
}

export function toAtomic(amount: number, decimals: number) {
  const value = Math.round(amount * 10 ** decimals)
  if (!Number.isSafeInteger(value) || value <= 0)
    throw new UserFacingError('The token amount is outside the supported range.')
  return BigInt(value)
}

export function toLamports(amount: number): Lamports {
  const value = Math.ceil(amount * 1e9)
  if (!Number.isSafeInteger(value) || value <= 0)
    throw new UserFacingError('The SOL amount is outside the supported range.')
  return lamports(BigInt(value))
}

export function explorer(signature: string, network: Bill['net'] = 'devnet') {
  return 'https://explorer.solana.com/tx/' + signature + (network === 'devnet' ? '?cluster=devnet' : '')
}
