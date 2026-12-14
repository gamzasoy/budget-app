import type { Transaction } from '../db/types'
import { monthRange } from './date'
import { formatNumber } from './money'
import { netAmount } from './summary'

/** 일요일부터 시작하는 주 단위 배열. 이 달이 아닌 칸은 null */
export function calendarWeeks(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number)
  const [, last] = monthRange(month)
  const lastDay = Number(last.slice(8))
  const startWeekday = new Date(y, m - 1, 1).getDay()

  const cells: (string | null)[] = Array(startWeekday).fill(null)
  for (let d = 1; d <= lastDay; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`)
  while (cells.length % 7 !== 0) cells.push(null)

  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export interface DayTotal {
  income: number
  /** 환급을 뺀 지출. 환급이 더 많으면 음수 */
  expense: number
  /** 그 날 환급받은 돈 */
  refund: number
  saving: number
  count: number
}

export function dailyTotals(txs: Transaction[]): Map<string, DayTotal> {
  const map = new Map<string, DayTotal>()
  for (const t of txs) {
    const cur = map.get(t.date) ?? { income: 0, expense: 0, refund: 0, saving: 0, count: 0 }
    cur[t.type] += netAmount(t)
    if (t.refund) cur.refund += t.amount
    cur.count += 1
    map.set(t.date, cur)
  }
  return map
}

/** 달력 칸에 들어갈 짧은 금액. 9,500 / 1.2만 / 120만 / 1.5억 */
export function formatCompact(n: number): string {
  if (n < 10_000) return formatNumber(n)
  if (n < 100_000_000) {
    const man = n / 10_000
    const v = man < 100 ? Math.floor(man * 10) / 10 : Math.floor(man)
    return `${v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만`
  }
  const eok = Math.floor((n / 100_000_000) * 10) / 10
  return `${String(eok).replace(/\.0$/, '')}억`
}

/**
 * 무지출 날짜 수: 기록을 시작한 날(firstDate)부터 오늘까지 중 지출이 없는 이 달의 날.
 * 환급만 있는 날도 무지출로 친다.
 */
export function noSpendDays(
  month: string,
  totals: Map<string, DayTotal>,
  firstDate: string | undefined,
  todayKey: string,
): Set<string> {
  const out = new Set<string>()
  if (!firstDate) return out
  for (const week of calendarWeeks(month)) {
    for (const d of week) {
      if (!d || d < firstDate || d > todayKey) continue
      const t = totals.get(d)
      // 환급을 빼기 전 지출(= 순지출 + 환급)이 없어야 무지출
      if (!t || t.expense + t.refund === 0) out.add(d)
    }
  }
  return out
}
