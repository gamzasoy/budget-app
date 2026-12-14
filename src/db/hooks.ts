import { useLiveQuery } from 'dexie-react-hooks'
import { monthRange } from '../lib/date'
import { db } from './db'
import type { Account, Category, Transaction } from './types'

const EMPTY_TX: Transaction[] = []

export function useMonthTransactions(month: string): Transaction[] {
  return (
    useLiveQuery(() => {
      const [from, to] = monthRange(month)
      return db.transactions.where('date').between(from, to, true, true).toArray()
    }, [month]) ?? EMPTY_TX
  )
}

export function useCategories(): Category[] | undefined {
  return useLiveQuery(() => db.categories.orderBy('order').toArray())
}

export function useAccounts(): Account[] | undefined {
  return useLiveQuery(() => db.accounts.orderBy('order').toArray())
}

/** id로 빠르게 찾기 위한 Map */
export function useCategoryMap(): Map<number, Category> {
  const cats = useCategories()
  return new Map((cats ?? []).map((c) => [c.id, c]))
}

export function useAccountMap(): Map<number, Account> {
  const accs = useAccounts()
  return new Map((accs ?? []).map((a) => [a.id, a]))
}

/** from~to(YYYY-MM-DD, 양 끝 포함) 사이 거래 */
export function useRangeTransactions(from: string, to: string): Transaction[] {
  return (
    useLiveQuery(() => db.transactions.where('date').between(from, to, true, true).toArray(), [from, to]) ??
    EMPTY_TX
  )
}
