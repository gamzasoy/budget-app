import { describe, expect, it } from 'vitest'
import { validateBackup } from './backup'

const valid = () => ({
  app: 'budget-app',
  version: 4,
  exportedAt: '2026-12-14T00:00:00.000Z',
  categories: [{ id: 1, name: '식비', type: 'expense', icon: '🍚', color: '#f97316', order: 0, hidden: false }],
  accounts: [{ id: 1, name: '카드', order: 0 }],
  transactions: [
    { id: 1, date: '2026-12-14', amount: 9000, type: 'expense', categoryId: 1, accountId: 1, memo: '점심', createdAt: 1 },
  ],
  budgets: [
    { id: 1, categoryId: 0, fromMonth: '2026-12', amount: 500000 },
    { id: 2, categoryId: 1, fromMonth: '2026-12', amount: 200000 },
  ],
  recurrings: [
    {
      id: 1, type: 'expense', amount: 13500, categoryId: 1, accountId: 1, memo: '넷플릭스',
      day: 18, startDate: '2026-12-01', lastDate: null as string | null, paused: false, createdAt: 1,
    },
  ],
  templates: [
    { id: 1, name: '', type: 'expense', amount: 4500, categoryId: 1, accountId: 1, memo: '아아', order: 0, useCount: 3, lastUsedAt: 1 },
  ],
})

describe('validateBackup', () => {
  it('정상 파일을 통과시킨다', () => {
    const r = validateBackup(valid())
    expect(r.transactions).toHaveLength(1)
    expect(r.categories[0].name).toBe('식비')
  })
  it('다른 앱 파일은 거부', () => {
    expect(() => validateBackup({ ...valid(), app: 'other' })).toThrow('이 앱에서 만든')
    expect(() => validateBackup(null)).toThrow()
  })
  it('미래 버전은 거부', () => {
    expect(() => validateBackup({ ...valid(), version: 99 })).toThrow('버전')
  })
  it('없는 카테고리를 가리키는 거래는 거부', () => {
    const d = valid()
    d.transactions[0].categoryId = 42
    expect(() => validateBackup(d)).toThrow('거래 1번')
  })
  it('음수·소수 금액, 잘못된 날짜는 거부', () => {
    for (const patch of [{ amount: -1 }, { amount: 1.5 }, { date: '2026/12/14' }]) {
      const d = valid()
      Object.assign(d.transactions[0], patch)
      expect(() => validateBackup(d)).toThrow('거래 1번')
    }
  })
  it('알 수 없는 필드는 버린다', () => {
    const d = valid()
    Object.assign(d.transactions[0], { evil: 'x' })
    expect(validateBackup(d).transactions[0]).not.toHaveProperty('evil')
  })
  it('예산이 없는 v1 백업도 읽는다', () => {
    const d: Record<string, unknown> = { ...valid(), version: 1 }
    delete d.budgets
    expect(validateBackup(d).budgets).toEqual([])
  })
  it('없는 카테고리 예산이나 잘못된 월은 거부', () => {
    const d = valid()
    d.budgets[1].categoryId = 42
    expect(() => validateBackup(d)).toThrow('예산 2번')
    const e = valid()
    e.budgets[0].fromMonth = '2026-12-01'
    expect(() => validateBackup(e)).toThrow('예산 1번')
  })
  it('예전(v2) 백업은 고정지출 없이 읽는다', () => {
    const d: Record<string, unknown> = { ...valid(), version: 2 }
    delete d.recurrings
    expect(validateBackup(d).recurrings).toEqual([])
  })
  it('거래의 고정지출 표시는 있는 규칙일 때만 남긴다', () => {
    const d = valid()
    Object.assign(d.transactions[0], { recurringId: 1 })
    expect(validateBackup(d).transactions[0].recurringId).toBe(1)
    Object.assign(d.transactions[0], { recurringId: 99 })
    expect(validateBackup(d).transactions[0]).not.toHaveProperty('recurringId')
  })
  it('잘못된 고정지출은 거부', () => {
    for (const patch of [{ day: 0 }, { day: 32 }, { categoryId: 42 }, { lastDate: '2026-12' }, { amount: 0 }]) {
      const d = valid()
      Object.assign(d.recurrings[0], patch)
      expect(() => validateBackup(d)).toThrow('고정지출 1번')
    }
  })
  it('예전(v3) 백업은 즐겨찾기 없이 읽는다', () => {
    const d: Record<string, unknown> = { ...valid(), version: 3 }
    delete d.templates
    expect(validateBackup(d).templates).toEqual([])
  })
  it('즐겨찾기는 그대로 읽고, 잘못되면 거부', () => {
    expect(validateBackup(valid()).templates[0]).toMatchObject({ memo: '아아', amount: 4500, useCount: 3 })
    for (const patch of [{ amount: -1 }, { categoryId: 42 }, { accountId: 42 }, { type: 'x' }]) {
      const d = valid()
      Object.assign(d.templates[0], patch)
      expect(() => validateBackup(d)).toThrow('즐겨찾기 1번')
    }
  })
  it('결제수단 잔액 정보는 그대로, 이상하면 버린다', () => {
    const d = valid()
    d.accounts = [{ id: 1, name: '통장', order: 0, baseBalance: -3000, baseDate: '2026-12-01', baseSetAt: 5 } as never]
    expect(validateBackup(d).accounts[0]).toEqual({ id: 1, name: '통장', order: 0, baseBalance: -3000, baseDate: '2026-12-01', baseSetAt: 5 })
    d.accounts = [{ id: 1, name: '통장', order: 0, baseBalance: 1.5, baseDate: '2026-12-01' } as never]
    expect(validateBackup(d).accounts[0]).toEqual({ id: 1, name: '통장', order: 0 })
  })
  it('저축 종류도 읽는다', () => {
    const d = valid()
    d.categories[0].type = 'saving'
    d.transactions[0].type = 'saving'
    const r = validateBackup(d)
    expect(r.categories[0].type).toBe('saving')
    expect(r.transactions[0].type).toBe('saving')
  })
})

describe('환급 백업', () => {
  it('지출 환급은 그대로 살린다', () => {
    const d = valid()
    d.version = 5
    Object.assign(d.transactions[0], { refund: true })
    expect(validateBackup(d).transactions[0].refund).toBe(true)
  })
  it('지출이 아닌 거래의 환급은 오류', () => {
    const d = valid()
    d.categories.push({ id: 2, name: '월급', type: 'income', icon: '💰', color: '#16a34a', order: 0, hidden: false })
    d.transactions.push({ id: 2, date: '2026-12-14', amount: 1, type: 'income', categoryId: 2, accountId: 1, memo: '', createdAt: 2, refund: true } as never)
    expect(() => validateBackup(d)).toThrow('거래 2번')
  })
})
