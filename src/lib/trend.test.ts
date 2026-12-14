import { describe, expect, it } from 'vitest'
import type { Transaction, TxType } from '../db/types'
import { averageOf, compareToPrevious, lastMonths, monthlyTotals } from './trend'

let id = 0
const tx = (date: string, amount: number, type: TxType = 'expense'): Transaction => ({
  id: ++id, date, amount, type, categoryId: 1, accountId: 1, memo: '', createdAt: id,
})

describe('lastMonths', () => {
  it('연도를 넘어 6개월, 오래된 달부터', () => {
    expect(lastMonths('2027-02', 6)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02'])
  })
})

describe('monthlyTotals', () => {
  it('빈 달은 0, 범위 밖은 무시', () => {
    const rows = monthlyTotals(
      [tx('2026-11-03', 1000), tx('2026-11-20', 500, 'income'), tx('2026-12-01', 2000), tx('2026-12-02', 300, 'saving'), tx('2026-05-01', 9999)],
      ['2026-10', '2026-11', '2026-12'],
    )
    expect(rows).toEqual([
      { month: '2026-10', income: 0, expense: 0, saving: 0 },
      { month: '2026-11', income: 500, expense: 1000, saving: 0 },
      { month: '2026-12', income: 0, expense: 2000, saving: 300 },
    ])
  })
})

describe('compareToPrevious', () => {
  const txs = [
    tx('2026-11-05', 10000),
    tx('2026-11-14', 5000),
    tx('2026-11-20', 30000), // 이번 달 14일 기준이면 빠진다
    tx('2026-12-02', 8000),
    tx('2026-12-14', 4000),
    tx('2026-12-10', 999, 'income'),
  ]
  it('이번 달이면 지난달도 같은 날까지만', () => {
    expect(compareToPrevious(txs, '2026-12', 'expense', '2026-12-14')).toEqual({
      current: 12000, previous: 15000, sameDay: 14,
    })
  })
  it('지난 달을 볼 때는 전체끼리', () => {
    expect(compareToPrevious(txs, '2026-12', 'expense', '2027-01-03')).toEqual({
      current: 12000, previous: 45000, sameDay: null,
    })
  })
  it('31일에는 30일짜리 지난달 전체', () => {
    const r = compareToPrevious([tx('2026-11-30', 7000)], '2026-12', 'expense', '2026-12-31')
    expect(r.previous).toBe(7000)
  })
})

describe('averageOf', () => {
  it('기록 있는 달만 평균', () => {
    const rows = [
      { month: 'a', income: 0, expense: 0, saving: 0 },
      { month: 'b', income: 0, expense: 100, saving: 0 },
      { month: 'c', income: 0, expense: 201, saving: 0 },
    ]
    expect(averageOf(rows, 'expense')).toBe(151)
    expect(averageOf(rows, 'income')).toBe(0)
  })
})

describe('환급', () => {
  it('달별 지출과 지난달 비교에서 뺀다', () => {
    const r = { ...tx('2026-12-05', 400), refund: true }
    const txs = [tx('2026-12-01', 1000), r]
    expect(monthlyTotals(txs, ['2026-12'])[0].expense).toBe(600)
    expect(compareToPrevious(txs, '2026-12', 'expense', '2026-12-31').current).toBe(600)
  })
})
