import { describe, expect, it } from 'vitest'
import type { Account, Transaction } from '../db/types'
import { accountBalance, accountIcon, afterBase, balanceBase, summarizeAccounts } from './accounts'

let id = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: ++id,
  type: 'expense',
  amount: 1000,
  categoryId: 1,
  accountId: 1,
  date: '2026-12-10',
  memo: '',
  createdAt: 100,
  ...p,
})
const bank: Account = { id: 1, name: '통장', order: 0, baseBalance: 500000, baseDate: '2026-12-10', baseSetAt: 200 }
const card: Account = { id: 2, name: '카드', order: 1 }

describe('afterBase', () => {
  it('기준일 이후거나 같은 날 나중에 적은 것만', () => {
    expect(afterBase(tx({ date: '2026-12-11' }), bank)).toBe(true)
    expect(afterBase(tx({ date: '2026-12-10', createdAt: 300 }), bank)).toBe(true)
    expect(afterBase(tx({ date: '2026-12-10', createdAt: 100 }), bank)).toBe(false)
    // 기준 뒤에 어제 날짜로 적은 건 이미 실제 잔액에 반영돼 있었다고 본다
    expect(afterBase(tx({ date: '2026-12-09', createdAt: 999 }), bank)).toBe(false)
    expect(afterBase(tx({ date: '2000-01-01' }), card)).toBe(true)
  })
})

describe('accountBalance', () => {
  it('기준 잔액 + 이후 수입 - 지출, 미래 날짜와 다른 결제수단은 빼고', () => {
    const txs = [
      tx({ date: '2026-12-09', amount: 7777 }), // 기준 전
      tx({ date: '2026-12-10', createdAt: 300, amount: 4500 }),
      tx({ date: '2026-12-12', type: 'income', amount: 30000 }),
      tx({ date: '2026-12-20', amount: 99999 }), // 미래
      tx({ date: '2026-12-12', accountId: 2, amount: 5555 }),
    ]
    expect(accountBalance(bank, txs, '2026-12-14')).toBe(500000 - 4500 + 30000)
    expect(accountBalance(card, txs, '2026-12-14')).toBeNull()
  })
})

describe('저축', () => {
  it('저축도 통장에서 나간 돈이라 잔액에서 빠진다', () => {
    const txs = [tx({ date: '2026-12-11', type: 'saving', amount: 100000 })]
    expect(accountBalance(bank, txs, '2026-12-14')).toBe(400000)
    expect(summarizeAccounts([bank], txs, '2026-12', '2026-12-14')[0]).toMatchObject({ expense: 100000, income: 0 })
  })
})

describe('summarizeAccounts', () => {
  it('그 달 지출·수입·건수', () => {
    const txs = [
      tx({ accountId: 2, date: '2026-12-01', amount: 9000 }),
      tx({ accountId: 2, date: '2026-12-05', amount: 1000 }),
      tx({ accountId: 2, date: '2026-11-30', amount: 5000 }),
      tx({ accountId: 1, date: '2026-12-11', type: 'income', amount: 20000 }),
    ]
    const [b, c] = summarizeAccounts([bank, card], txs, '2026-12', '2026-12-14')
    expect(c).toMatchObject({ expense: 10000, income: 0, count: 2, balance: null })
    expect(b).toMatchObject({ expense: 0, income: 20000, count: 1, balance: 520000 })
  })
})

describe('balanceBase / accountIcon', () => {
  it('잔액 맞추기 값', () => {
    expect(balanceBase(1000, '2026-12-14', 5)).toEqual({ baseBalance: 1000, baseDate: '2026-12-14', baseSetAt: 5 })
  })
  it('이름으로 아이콘', () => {
    expect(accountIcon('현금')).toBe('💵')
    expect(accountIcon('신한카드')).toBe('💳')
    expect(accountIcon('계좌이체')).toBe('🏦')
    expect(accountIcon('카카오페이')).toBe('📱')
    expect(accountIcon('비상금')).toBe('👛')
  })
})

describe('환급', () => {
  it('잔액에 더하고, 그 달 사용액에서 뺀다', () => {
    const txs = [
      tx({ accountId: 1, date: '2026-12-11', amount: 9000 }),
      tx({ accountId: 1, date: '2026-12-12', amount: 3000, refund: true }),
    ]
    expect(accountBalance(bank, txs, '2026-12-31')).toBe(500000 - 9000 + 3000)
    expect(summarizeAccounts([bank], txs, '2026-12', '2026-12-31')[0]).toMatchObject({ expense: 6000, income: 0 })
  })
})
