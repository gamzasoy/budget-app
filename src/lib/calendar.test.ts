import { describe, expect, it } from 'vitest'
import type { Transaction } from '../db/types'
import { calendarWeeks, dailyTotals, formatCompact, noSpendDays } from './calendar'

let id = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: ++id, date: '2026-12-01', amount: 1000, type: 'expense',
  categoryId: 1, accountId: 1, memo: '', createdAt: id, ...p,
})

describe('calendarWeeks', () => {
  it('2026년 12월은 화요일 시작, 5주', () => {
    const w = calendarWeeks('2026-12')
    expect(w).toHaveLength(5)
    expect(w[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(w[4]).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null])
  })
  it('일요일 시작 2월은 딱 4주', () => {
    // 2026-02-01은 일요일, 28일
    const w = calendarWeeks('2026-02')
    expect(w).toHaveLength(4)
    expect(w[0][0]).toBe('2026-02-01')
    expect(w[3][6]).toBe('2026-02-28')
  })
  it('6주가 필요한 달', () => {
    // 2026-08-01은 토요일, 31일
    expect(calendarWeeks('2026-08')).toHaveLength(6)
  })
})

describe('dailyTotals', () => {
  it('날짜별 수입/지출/건수', () => {
    const m = dailyTotals([
      tx({ date: '2026-12-01', amount: 3000 }),
      tx({ date: '2026-12-01', amount: 500, type: 'income' }),
      tx({ date: '2026-12-02', amount: 7000 }),
    ])
    expect(m.get('2026-12-01')).toEqual({ income: 500, expense: 3000, refund: 0, saving: 0, count: 2 })
    expect(m.get('2026-12-02')).toEqual({ income: 0, expense: 7000, refund: 0, saving: 0, count: 1 })
  })
})

describe('formatCompact', () => {
  it('만 단위로 줄인다 (내림)', () => {
    expect(formatCompact(0)).toBe('0')
    expect(formatCompact(9500)).toBe('9,500')
    expect(formatCompact(10000)).toBe('1만')
    expect(formatCompact(12500)).toBe('1.2만')
    expect(formatCompact(99999)).toBe('9.9만')
    expect(formatCompact(3200000)).toBe('320만')
    expect(formatCompact(12345678)).toBe('1,234만')
    expect(formatCompact(150000000)).toBe('1.5억')
  })
})

describe('noSpendDays', () => {
  const totals = dailyTotals([
    tx({ date: '2026-12-03' }),
    tx({ date: '2026-12-05', type: 'income' }), // 수입만 있는 날은 무지출
  ])
  it('기록 시작일부터 오늘까지, 지출 없는 날', () => {
    const s = noSpendDays('2026-12', totals, '2026-12-02', '2026-12-06')
    expect([...s]).toEqual(['2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06'])
  })
  it('기록이 없으면 비어 있다', () => {
    expect(noSpendDays('2026-12', totals, undefined, '2026-12-06').size).toBe(0)
  })
})

describe('환급', () => {
  it('그 날 지출에서 빼고, 환급만 있는 날은 무지출', () => {
    const m = dailyTotals([
      tx({ date: '2026-12-01', amount: 3000 }),
      tx({ date: '2026-12-01', amount: 1000, refund: true }),
      tx({ date: '2026-12-02', amount: 2000, refund: true }),
    ])
    expect(m.get('2026-12-01')).toMatchObject({ expense: 2000, refund: 1000 })
    expect(m.get('2026-12-02')).toMatchObject({ expense: -2000, refund: 2000 })
    const ns = noSpendDays('2026-12', m, '2026-12-01', '2026-12-02')
    expect([...ns]).toEqual(['2026-12-02'])
  })
})
