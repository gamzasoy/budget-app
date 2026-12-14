import type { Transaction, TxType } from '../db/types'

export interface Totals {
  income: number
  expense: number
  saving: number
  /** 수입 - 지출 - 저축 (쓸 수 있게 남은 돈) */
  balance: number
}

export function summarize(txs: Transaction[]): Totals {
  const sum = { income: 0, expense: 0, saving: 0 }
  for (const t of txs) sum[t.type] += t.amount
  return { ...sum, balance: sum.income - sum.expense - sum.saving }
}

export interface DayGroup extends Totals {
  date: string
  items: Transaction[]
}

/** 날짜별로 묶는다. 최신 날짜, 최신 입력 순. */
export function groupByDate(txs: Transaction[]): DayGroup[] {
  const map = new Map<string, Transaction[]>()
  for (const t of txs) {
    const list = map.get(t.date)
    if (list) list.push(t)
    else map.set(t.date, [t])
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([date, items]) => {
      items.sort((a, b) => b.createdAt - a.createdAt)
      return { date, items, ...summarize(items) }
    })
}

export interface CategoryShare {
  categoryId: number
  total: number
  ratio: number // 0~1
  count: number
}

/** 카테고리별 합계. 큰 금액 순. */
export function byCategory(txs: Transaction[], type: TxType): CategoryShare[] {
  const map = new Map<number, { total: number; count: number }>()
  let sum = 0
  for (const t of txs) {
    if (t.type !== type) continue
    const cur = map.get(t.categoryId) ?? { total: 0, count: 0 }
    cur.total += t.amount
    cur.count += 1
    map.set(t.categoryId, cur)
    sum += t.amount
  }
  return [...map.entries()]
    .map(([categoryId, { total, count }]) => ({
      categoryId,
      total,
      count,
      ratio: sum ? total / sum : 0,
    }))
    .sort((a, b) => b.total - a.total)
}
