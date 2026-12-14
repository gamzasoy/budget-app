import type { Transaction, TxType } from '../db/types'

export interface Totals {
  income: number
  expense: number
  saving: number
  /** 수입 - 지출 - 저축 (쓸 수 있게 남은 돈) */
  balance: number
}

/** 이 거래가 자기 종류 합계에 더하는 값. 환급은 지출에서 빼므로 음수 */
export const netAmount = (t: Pick<Transaction, 'amount' | 'refund'>): number => (t.refund ? -t.amount : t.amount)

export function summarize(txs: Transaction[]): Totals {
  const sum = { income: 0, expense: 0, saving: 0 }
  for (const t of txs) sum[t.type] += netAmount(t)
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

/** 카테고리별 합계(환급은 뺀 값). 큰 금액 순. 환급이 더 많아 0 이하인 카테고리는 뺀다. */
export function byCategory(txs: Transaction[], type: TxType): CategoryShare[] {
  const map = new Map<number, { total: number; count: number }>()
  for (const t of txs) {
    if (t.type !== type) continue
    const cur = map.get(t.categoryId) ?? { total: 0, count: 0 }
    cur.total += netAmount(t)
    cur.count += 1
    map.set(t.categoryId, cur)
  }
  const rows = [...map.entries()].filter(([, { total }]) => total > 0)
  const sum = rows.reduce((s, [, { total }]) => s + total, 0)
  return rows
    .map(([categoryId, { total, count }]) => ({
      categoryId,
      total,
      count,
      ratio: sum ? total / sum : 0,
    }))
    .sort((a, b) => b.total - a.total)
}
