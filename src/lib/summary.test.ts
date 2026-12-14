import { describe, expect, it } from 'vitest'
import type { Transaction } from '../db/types'
import { byCategory, groupByDate, summarize } from './summary'

let id = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: ++id, date: '2026-12-01', amount: 1000, type: 'expense',
  categoryId: 1, accountId: 1, memo: '', createdAt: id, ...p,
})

describe('summarize', () => {
  it('수입, 지출, 잔액', () => {
    const r = summarize([
      tx({ amount: 3000 }),
      tx({ amount: 2000 }),
      tx({ amount: 10000, type: 'income' }),
      tx({ amount: 4000, type: 'saving' }),
    ])
    // 저축은 지출에 넣지 않고, 남은 돈에서는 뺀다
    expect(r).toEqual({ income: 10000, expense: 5000, saving: 4000, balance: 1000 })
  })
  it('빈 목록', () => {
    expect(summarize([])).toEqual({ income: 0, expense: 0, saving: 0, balance: 0 })
  })
})

describe('groupByDate', () => {
  it('최신 날짜, 최신 입력 순으로 묶는다', () => {
    const a = tx({ date: '2026-12-01', createdAt: 1 })
    const b = tx({ date: '2026-12-03', createdAt: 2 })
    const c = tx({ date: '2026-12-01', createdAt: 3, type: 'income', amount: 500 })
    const g = groupByDate([a, b, c])
    expect(g.map((x) => x.date)).toEqual(['2026-12-03', '2026-12-01'])
    expect(g[1].items.map((x) => x.id)).toEqual([c.id, a.id])
    expect(g[1]).toMatchObject({ income: 500, expense: 1000 })
  })
})

describe('byCategory', () => {
  it('해당 유형만, 큰 금액 순, 비율 합 1', () => {
    const r = byCategory(
      [
        tx({ categoryId: 1, amount: 1000 }),
        tx({ categoryId: 2, amount: 3000 }),
        tx({ categoryId: 1, amount: 1000 }),
        tx({ categoryId: 9, amount: 99999, type: 'income' }),
      ],
      'expense',
    )
    expect(r.map((x) => [x.categoryId, x.total, x.count])).toEqual([[2, 3000, 1], [1, 2000, 2]])
    expect(r[0].ratio).toBeCloseTo(0.6)
    expect(r.reduce((s, x) => s + x.ratio, 0)).toBeCloseTo(1)
  })
})
