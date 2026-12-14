/** 날짜는 로컬 기준 'YYYY-MM-DD', 월은 'YYYY-MM' 문자열로 다룬다. */

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function today(): string {
  return toDateKey(new Date())
}

export function monthOf(dateKey: string): string {
  return dateKey.slice(0, 7)
}

export function currentMonth(): string {
  return monthOf(today())
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** 해당 월의 첫날과 마지막 날 (조회 범위용) */
export function monthRange(month: string): [string, string] {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return [`${month}-01`, `${month}-${pad(last)}`]
}

/** '2026-12' -> '2026년 12월' */
export function formatMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${y}년 ${m}월`
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** '2026-12-14' -> '14일 (월)' */
export function formatDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const wd = WEEKDAYS[new Date(y, m - 1, d).getDay()]
  return `${d}일 (${wd})`
}

export function daysBetween(fromMs: number, toMs: number): number {
  return Math.floor((toMs - fromMs) / 86_400_000)
}

/** '2026-12-14' -> '12월 14일 (월)'. 올해가 아니면 앞에 연도를 붙인다. */
export function formatDayFull(dateKey: string, todayKey = today()): string {
  const [y, m] = dateKey.split('-').map(Number)
  const md = `${m}월 ${formatDay(dateKey)}`
  return dateKey.slice(0, 4) === todayKey.slice(0, 4) ? md : `${y}년 ${md}`
}
