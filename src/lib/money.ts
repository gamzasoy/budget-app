import type { TxType } from '../db/types'

/** 금액은 항상 원 단위 정수로 다룬다. */

export const MAX_AMOUNT = 999_999_999_999

/** 입력 문자열에서 숫자만 뽑아 정수로 바꾼다. 비어 있으면 0. */
export function parseAmount(input: string): number {
  const digits = input.replace(/\D/g, '').replace(/^0+/, '')
  if (!digits) return 0
  const n = Number(digits.slice(0, 12))
  return Math.min(n, MAX_AMOUNT)
}

/** 1234567 -> "1,234,567" */
export function formatNumber(n: number): string {
  return Math.trunc(n).toLocaleString('ko-KR')
}

/** 1234567 -> "1,234,567원" */
export function formatWon(n: number): string {
  return `${formatNumber(n)}원`
}

/** 부호가 붙은 금액. 지출은 -, 수입과 환급은 +, 저축은 부호 없이 */
export function formatSigned(n: number, type: TxType, refund = false): string {
  return `${type === 'income' || refund ? '+' : type === 'expense' ? '-' : ''}${formatNumber(n)}`
}
