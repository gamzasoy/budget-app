import type { Recurring, Transaction, TxType } from '../db/types'
import { addMonths, monthOf, monthRange, toDateKey } from './date'

/** 그 달의 day일. 짧은 달이면 마지막 날로 당긴다. */
export function dateInMonth(month: string, day: number): string {
  const [, last] = monthRange(month)
  const d = Math.min(day, Number(last.slice(8)))
  return `${month}-${String(d).padStart(2, '0')}`
}

type Rule = Pick<Recurring, 'day' | 'startDate' | 'lastDate'>

/**
 * 지금 적어야 할 날짜들 (오래된 것부터).
 * startDate 이상, lastDate 초과, 오늘 이하.
 */
export function dueDates(rule: Rule, todayKey: string): string[] {
  const out: string[] = []
  const endMonth = monthOf(todayKey)
  for (let m = monthOf(rule.startDate); m <= endMonth; m = addMonths(m, 1)) {
    const d = dateInMonth(m, rule.day)
    if (d < rule.startDate || d > todayKey) continue
    if (rule.lastDate && d <= rule.lastDate) continue
    out.push(d)
  }
  return out
}

/** 아직 적지 않은 다음 날짜 (오늘 포함, 오늘 이후) */
export function nextDate(rule: Rule, todayKey: string): string {
  const floor = [rule.startDate, todayKey, rule.lastDate ? dayAfter(rule.lastDate) : ''].sort().at(-1)!
  let m = monthOf(floor)
  for (;;) {
    const d = dateInMonth(m, rule.day)
    if (d >= floor) return d
    m = addMonths(m, 1)
  }
}

export function dayAfter(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  return toDateKey(new Date(y, m - 1, d + 1))
}

export function dayBefore(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  return toDateKey(new Date(y, m - 1, d - 1))
}

/**
 * 규칙을 바꾸거나 다시 켤 때: 지난 날짜를 소급해서 적지 않도록
 * lastDate를 어제 이후로 당겨 둔다. (오늘 날짜 것은 적힌다)
 */
export function skipPast(lastDate: string | null, todayKey: string): string {
  const y = dayBefore(todayKey)
  return lastDate && lastDate > y ? lastDate : y
}

export function describeDay(day: number): string {
  return day >= 31 ? '매달 말일' : `매달 ${day}일`
}

export interface Upcoming<T extends Rule> {
  rule: T
  date: string
}

/** 이번 달에 아직 남은 고정 거래 (날짜순) */
export function upcomingThisMonth<T extends Rule & { paused: boolean }>(rules: T[], todayKey: string): Upcoming<T>[] {
  const month = monthOf(todayKey)
  return rules
    .filter((r) => !r.paused)
    .map((rule) => ({ rule, date: nextDate(rule, todayKey) }))
    .filter((u) => monthOf(u.date) === month)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export interface RecurringItem {
  /** 고정지출 규칙 id (규칙을 지웠어도 거래에 남은 id) */
  recurringId: number
  /** 규칙이 남아 있으면 규칙, 지웠으면 undefined */
  rule?: Recurring
  memo: string
  categoryId: number
  accountId: number
  /** 이 달에 적힌 금액 합계. 예정이면 규칙 금액 */
  amount: number
  /** 이 달에 적힌 날짜(들), 예정이면 예정일 */
  dates: string[]
  /** 아직 안 적힌 이번 달(또는 다음 달들) 예정 */
  upcoming: boolean
}

export interface RecurringReport {
  items: RecurringItem[]
  /** 이 달에 이미 적힌 고정 거래 합계 */
  done: number
  /** 이 달에 더 나갈(들어올) 예정 합계 */
  upcoming: number
}

type Tx = Pick<Transaction, 'date' | 'amount' | 'type' | 'categoryId' | 'accountId' | 'memo' | 'recurringId'>

/**
 * 통계용: 그 달의 고정 거래를 규칙별로 모은다.
 * 이미 적힌 거래(recurringId가 있는 거래)와, 이번 달·앞으로의 달이면 아직 안 적힌 예정 거래까지.
 * 적힌 것 먼저, 그 안에서 날짜순.
 */
export function recurringReport(
  txs: Tx[],
  rules: Recurring[],
  month: string,
  type: TxType,
  todayKey: string,
): RecurringReport {
  const ruleMap = new Map(rules.map((r) => [r.id, r]))
  const byRule = new Map<number, RecurringItem>()
  for (const t of txs) {
    if (t.recurringId === undefined || t.type !== type || monthOf(t.date) !== month) continue
    const cur = byRule.get(t.recurringId)
    if (cur) {
      cur.amount += t.amount
      cur.dates.push(t.date)
      continue
    }
    const rule = ruleMap.get(t.recurringId)
    byRule.set(t.recurringId, {
      recurringId: t.recurringId,
      rule,
      // 규칙 이름이 바뀌었으면 지금 이름으로
      memo: rule?.memo ?? t.memo,
      categoryId: rule?.categoryId ?? t.categoryId,
      accountId: rule?.accountId ?? t.accountId,
      amount: t.amount,
      dates: [t.date],
      upcoming: false,
    })
  }
  const done = [...byRule.values()]
  for (const d of done) d.dates.sort()

  const upcoming: RecurringItem[] = []
  const thisMonth = monthOf(todayKey)
  if (month >= thisMonth) {
    for (const r of rules) {
      if (r.paused || r.type !== type || byRule.has(r.id)) continue
      const date = month === thisMonth ? nextDate(r, todayKey) : dateInMonth(month, r.day)
      if (monthOf(date) !== month || date < r.startDate || (r.lastDate && date <= r.lastDate)) continue
      upcoming.push({
        recurringId: r.id,
        rule: r,
        memo: r.memo,
        categoryId: r.categoryId,
        accountId: r.accountId,
        amount: r.amount,
        dates: [date],
        upcoming: true,
      })
    }
  }
  const byDate = (a: RecurringItem, b: RecurringItem) => (a.dates[0] < b.dates[0] ? -1 : a.dates[0] > b.dates[0] ? 1 : 0)
  done.sort(byDate)
  upcoming.sort(byDate)
  const sum = (xs: RecurringItem[]) => xs.reduce((s, x) => s + x.amount, 0)
  return { items: [...done, ...upcoming], done: sum(done), upcoming: sum(upcoming) }
}
