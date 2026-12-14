import type { Account, Transaction } from '../db/types'

export interface AccountSummary {
  account: Account
  /** 잔액 관리를 켠 결제수단이면 오늘까지의 잔액, 아니면 null */
  balance: number | null
  /** 보고 있는 달의 지출·수입 */
  expense: number
  income: number
  count: number
}

export const isTracked = (a: Account): boolean => typeof a.baseDate === 'string' && a.baseDate !== ''

/** 이 거래가 잔액 기준 이후에 생긴 것인지 (기준 때 입력한 잔액에 이미 들어 있지 않은지) */
export function afterBase(t: Pick<Transaction, 'date' | 'createdAt'>, a: Account): boolean {
  if (!isTracked(a)) return true
  const d = a.baseDate!
  return t.date > d || (t.date === d && t.createdAt > (a.baseSetAt ?? 0))
}

/** 잔액에 더하는 값. 수입과 환급은 들어온 돈, 지출과 저축은 나간 돈 */
const signed = (t: Pick<Transaction, 'type' | 'amount' | 'refund'>) =>
  t.type === 'income' || t.refund ? t.amount : -t.amount

/** 오늘까지의 잔액. 미래 날짜로 적어 둔 거래는 빼고 */
export function accountBalance(a: Account, txs: Transaction[], todayKey: string): number | null {
  if (!isTracked(a)) return null
  let sum = a.baseBalance ?? 0
  for (const t of txs) {
    if (t.accountId === a.id && t.date <= todayKey && afterBase(t, a)) sum += signed(t)
  }
  return sum
}

/** 결제수단별 잔액과 그 달 사용액. month는 YYYY-MM */
export function summarizeAccounts(
  accounts: Account[],
  txs: Transaction[],
  month: string,
  todayKey: string,
): AccountSummary[] {
  return accounts.map((account) => {
    let expense = 0
    let income = 0
    let count = 0
    for (const t of txs) {
      if (t.accountId !== account.id || !t.date.startsWith(month)) continue
      count++
      // 저축도 이 결제수단에서 나간 돈. 환급은 그 달 사용액에서 뺀다
      if (t.type === 'income') income += t.amount
      else if (t.refund) expense -= t.amount
      else expense += t.amount
    }
    return { account, balance: accountBalance(account, txs, todayKey), expense, income, count }
  })
}

/** "지금 잔액은 X원"으로 맞출 때 저장할 값 */
export function balanceBase(
  amount: number,
  todayKey: string,
  now: number,
): Required<Pick<Account, 'baseBalance' | 'baseDate' | 'baseSetAt'>> {
  return { baseBalance: amount, baseDate: todayKey, baseSetAt: now }
}

/** 이름으로 고르는 아이콘 */
export function accountIcon(name: string): string {
  if (/현금|지갑|용돈/.test(name)) return '💵'
  if (/통장|계좌|은행|저축|적금|이체/.test(name)) return '🏦'
  if (/페이|pay/i.test(name)) return '📱'
  if (/카드|card/i.test(name)) return '💳'
  return '👛'
}
