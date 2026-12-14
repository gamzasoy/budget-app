import { describe, expect, it } from 'vitest'
import type { Account, Category, Transaction } from '../db/types'
import { filterTransactions, normalizeRange, presetRange, sortTransactions } from './search'

let id = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: ++id, date: '2026-12-01', amount: 1000, type: 'expense',
  categoryId: 1, accountId: 1, memo: '', createdAt: id, ...p,
})
const catMap = new Map<number, Category>([
  [1, { id: 1, name: '식비', type: 'expense', icon: '🍚', color: '#000', order: 0, hidden: false }],
  [2, { id: 2, name: '카페', type: 'expense', icon: '☕', color: '#000', order: 1, hidden: false }],
  [9, { id: 9, name: '월급', type: 'income', icon: '💰', color: '#000', order: 0, hidden: false }],
])
const accMap = new Map<number, Account>([
  [1, { id: 1, name: '카드', order: 0 }],
  [2, { id: 2, name: '현금', order: 1 }],
])

describe('presetRange', () => {
  const today = '2026-02-14'
  it('달 단위 프리셋은 연도를 넘는다', () => {
    expect(presetRange('thisMonth', today)).toEqual(['2026-02-01', '2026-02-28'])
    expect(presetRange('lastMonth', today)).toEqual(['2026-01-01', '2026-01-31'])
    expect(presetRange('last3', today)).toEqual(['2025-12-01', '2026-02-28'])
  })
  it('올해, 전체, 직접', () => {
    expect(presetRange('thisYear', today)).toEqual(['2026-01-01', '2026-12-31'])
    expect(presetRange('all', today)).toEqual(['0000-01-01', '9999-12-31'])
    expect(presetRange('custom', today)).toBeNull()
  })
})

describe('normalizeRange', () => {
  it('거꾸로면 바꾸고, 빈 칸은 끝없이', () => {
    expect(normalizeRange('2026-12-10', '2026-12-01')).toEqual(['2026-12-01', '2026-12-10'])
    expect(normalizeRange('', '2026-12-01')).toEqual(['0000-01-01', '2026-12-01'])
    expect(normalizeRange('2026-12-01', '')).toEqual(['2026-12-01', '9999-12-31'])
  })
})

describe('filterTransactions', () => {
  const txs = [
    tx({ memo: '점심 김치찌개', categoryId: 1 }),
    tx({ memo: '아아', categoryId: 2, accountId: 2 }),
    tx({ memo: '', categoryId: 2 }),
    tx({ memo: '12월 월급', categoryId: 9, type: 'income' }),
  ]
  const f = (p: Partial<Parameters<typeof filterTransactions>[1]>) =>
    filterTransactions(txs, { query: '', type: 'all', categoryIds: new Set(), ...p }, catMap, accMap).map((t) => t.id)
  const [a, b, c, d] = txs.map((t) => t.id)

  it('검색어는 메모·카테고리·결제수단에서, 대소문자 무시', () => {
    expect(f({ query: '김치' })).toEqual([a])
    expect(f({ query: '카페' })).toEqual([b, c])
    expect(f({ query: '현금' })).toEqual([b])
  })
  it('여러 단어는 모두 들어 있어야 한다', () => {
    expect(f({ query: '카페 현금' })).toEqual([b])
    expect(f({ query: '카페 김치' })).toEqual([])
  })
  it('유형, 카테고리 여러 개', () => {
    expect(f({ type: 'income' })).toEqual([d])
    expect(f({ categoryIds: new Set([1, 9]) })).toEqual([a, d])
    expect(f({ categoryIds: new Set([2]), query: '아아' })).toEqual([b])
  })
})

describe('sortTransactions', () => {
  it('최신순은 날짜, 같은 날은 나중에 적은 것 먼저 / 금액순은 큰 것부터', () => {
    const x = tx({ date: '2026-12-01', amount: 5000, createdAt: 1 })
    const y = tx({ date: '2026-12-03', amount: 100, createdAt: 2 })
    const z = tx({ date: '2026-12-01', amount: 9000, createdAt: 3 })
    expect(sortTransactions([x, y, z], 'date').map((t) => t.id)).toEqual([y.id, z.id, x.id])
    expect(sortTransactions([x, y, z], 'amount').map((t) => t.id)).toEqual([z.id, x.id, y.id])
  })
})
