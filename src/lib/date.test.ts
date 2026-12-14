import { describe, expect, it } from 'vitest'
import { addMonths, formatDay, formatMonth, monthRange, toDateKey } from './date'

describe('date', () => {
  it('로컬 날짜 키', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
  it('월 이동은 연도를 넘나든다', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-03', -14)).toBe('2025-01')
  })
  it('월 범위는 마지막 날까지', () => {
    expect(monthRange('2026-02')).toEqual(['2026-02-01', '2026-02-28'])
    expect(monthRange('2028-02')).toEqual(['2028-02-01', '2028-02-29'])
    expect(monthRange('2026-12')).toEqual(['2026-12-01', '2026-12-31'])
  })
  it('표시 형식', () => {
    expect(formatMonth('2026-03')).toBe('2026년 3월')
    expect(formatDay('2026-12-14')).toBe('14일 (월)')
  })
})
