import type { Recurring } from '../db/types'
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
