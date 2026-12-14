import { useLiveQuery } from 'dexie-react-hooks'
import { accountBalance, balanceBase, isTracked, summarizeAccounts, type AccountSummary } from '../lib/accounts'
import { today } from '../lib/date'
import { db } from './db'

/** 결제수단별 잔액과 그 달 사용액 */
export function useAccountSummaries(month: string): AccountSummary[] | undefined {
  return useLiveQuery(async () => {
    const [accounts, txs] = await Promise.all([db.accounts.orderBy('order').toArray(), db.transactions.toArray()])
    return summarizeAccounts(accounts, txs, month, today())
  }, [month])
}

/** "지금 실제 잔액은 amount원"으로 맞춘다 */
export async function setBalance(id: number, amount: number): Promise<void> {
  await db.accounts.update(id, balanceBase(amount, today(), Date.now()))
}

/** 잔액 관리 끄기 */
export async function stopTracking(id: number): Promise<void> {
  await db.accounts
    .where('id')
    .equals(id)
    .modify((a) => {
      delete a.baseBalance
      delete a.baseDate
      delete a.baseSetAt
    })
}

/**
 * 결제수단끼리 돈을 옮긴다 (ATM 출금, 카드값 납부 등).
 * 지출·수입으로 치지 않고, 잔액을 관리하는 쪽의 기준 잔액만 옮긴 만큼 바꾼다.
 */
export async function transfer(fromId: number, toId: number, amount: number): Promise<void> {
  await db.transaction('rw', db.accounts, async () => {
    const [from, to] = await Promise.all([db.accounts.get(fromId), db.accounts.get(toId)])
    if (!from || !to) throw new Error('결제수단을 찾을 수 없어요.')
    if (from && isTracked(from)) await db.accounts.update(fromId, { baseBalance: (from.baseBalance ?? 0) - amount })
    if (to && isTracked(to)) await db.accounts.update(toId, { baseBalance: (to.baseBalance ?? 0) + amount })
  })
}

/** 지금 잔액 (잔액 관리를 안 하면 null) */
export async function currentBalance(id: number): Promise<number | null> {
  const a = await db.accounts.get(id)
  if (!a) return null
  return accountBalance(a, await db.transactions.where('accountId').equals(id).toArray(), today())
}
