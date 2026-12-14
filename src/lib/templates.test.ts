import { describe, expect, it } from 'vitest'
import type { Category, Transaction } from '../db/types'
import { presetLabel, suggestFrequent } from './templates'

let id = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: ++id, date: '2026-12-01', amount: 1000, type: 'expense',
  categoryId: 1, accountId: 1, memo: '', createdAt: id, ...p,
})

describe('suggestFrequent', () => {
  const txs = [
    tx({ memo: '아아', categoryId: 2, amount: 4500, date: '2026-12-01' }),
    tx({ memo: '아아', categoryId: 2, amount: 4500, date: '2026-12-03' }),
    tx({ memo: '아아 ', categoryId: 2, amount: 5000, date: '2026-12-10', accountId: 2 }), // 메모 끝 공백은 같은 것
    tx({ memo: '', categoryId: 3, amount: 1450, date: '2026-12-02' }),
    tx({ memo: '', categoryId: 3, amount: 1450, date: '2026-12-04' }),
    tx({ memo: '', categoryId: 3, amount: 1450, date: '2026-12-05' }),
    tx({ memo: '점심', categoryId: 1, amount: 9000, date: '2026-12-01' }),
    tx({ memo: '점심', categoryId: 1, amount: 12000, date: '2026-12-08' }),
    tx({ memo: '한 번만', categoryId: 1, amount: 3000 }),
    tx({ memo: '넷플릭스', categoryId: 5, amount: 13500, recurringId: 1 }),
    tx({ memo: '넷플릭스', categoryId: 5, amount: 13500, recurringId: 1 }),
  ]

  it('2번 이상, 많이 쓴 순서', () => {
    const r = suggestFrequent(txs, [])
    expect(r.map((s) => [s.categoryId, s.memo, s.count])).toEqual([
      [2, '아아', 3],
      [3, '', 3],
      [1, '점심', 2],
    ])
  })
  it('금액은 가장 많이 쓴 금액, 다 다르면 0. 결제수단은 최근 것', () => {
    const [coffee, bus, lunch] = suggestFrequent(txs, [])
    expect(coffee.amount).toBe(4500)
    expect(coffee.accountId).toBe(2)
    expect(bus.amount).toBe(1450)
    expect(lunch.amount).toBe(0)
  })
  it('같은 횟수면 최근에 쓴 것 먼저', () => {
    // 아아(최근 12-10)와 교통(12-05) 모두 3번
    expect(suggestFrequent(txs, [])[0].memo).toBe('아아')
  })
  it('즐겨찾기에 이미 있는 건 빼고, 고정지출 자동 거래도 뺀다', () => {
    const r = suggestFrequent(txs, [{ type: 'expense', categoryId: 2, memo: '아아' }])
    expect(r.map((s) => s.memo)).toEqual(['', '점심'])
    expect(r.some((s) => s.memo === '넷플릭스')).toBe(false)
  })
  it('개수 제한', () => {
    expect(suggestFrequent(txs, [], 1)).toHaveLength(1)
  })
})

describe('presetLabel', () => {
  const catMap = new Map<number, Category>([
    [3, { id: 3, name: '교통', type: 'expense', icon: '🚌', color: '#000', order: 0, hidden: false }],
  ])
  it('이름 > 메모 > 카테고리', () => {
    expect(presetLabel({ name: '출근 버스', memo: '버스', categoryId: 3 }, catMap)).toBe('출근 버스')
    expect(presetLabel({ name: ' ', memo: '버스', categoryId: 3 }, catMap)).toBe('버스')
    expect(presetLabel({ memo: '', categoryId: 3 }, catMap)).toBe('교통')
  })
})
