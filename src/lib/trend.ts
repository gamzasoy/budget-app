import type { Transaction, TxType } from '../db/types'
import { addMonths, monthOf } from './date'
import { netAmount } from './summary'

/** month를 마지막으로 하는 n개월 (오래된 달부터) */
export function lastMonths(month: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addMonths(month, i - n + 1))
}

export interface MonthTotal {
  month: string
  income: number
  expense: number
  saving: number
}

/** 달별 수입·지출·저축 합계. 기록이 없는 달도 0으로 채운다. */
export function monthlyTotals(txs: Transaction[], months: string[]): MonthTotal[] {
  const map = new Map(months.map((m) => [m, { month: m, income: 0, expense: 0, saving: 0 }]))
  for (const t of txs) {
    const row = map.get(monthOf(t.date))
    if (row) row[t.type] += netAmount(t)
  }
  return months.map((m) => map.get(m)!)
}

export interface Comparison {
  current: number
  previous: number
  /** 이번 달이라 지난달도 같은 날까지만 비교했는지 */
  sameDay: number | null
}

/**
 * 지난달과 비교. 이번 달(진행 중)이면 지난달도 같은 날짜까지만 더해서 공정하게 비교한다.
 * 지난달이 30일이고 오늘이 31일이면 지난달 전체와 비교.
 */
export function compareToPrevious(
  txs: Transaction[],
  month: string,
  type: TxType,
  todayKey: string,
): Comparison {
  const prev = addMonths(month, -1)
  const sameDay = monthOf(todayKey) === month ? Number(todayKey.slice(8)) : null
  let current = 0
  let previous = 0
  for (const t of txs) {
    if (t.type !== type) continue
    const m = monthOf(t.date)
    if (m === month) current += netAmount(t)
    else if (m === prev && (sameDay === null || Number(t.date.slice(8)) <= sameDay)) previous += netAmount(t)
  }
  return { current, previous, sameDay }
}

/** 기록이 있는 달만으로 낸 평균. 기록이 하나도 없으면 0 */
export function averageOf(rows: MonthTotal[], type: TxType): number {
  const vals = rows.map((r) => r[type]).filter((v) => v > 0)
  return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : 0
}
