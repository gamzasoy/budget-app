import { describe, expect, it } from 'vitest'
import type { Transaction } from '../db/types'
import { buildMemoIndex, findMatch, matchMemos } from './memo'

let id = 0
const tx = (memo: string, p: Partial<Transaction> = {}): Transaction => ({
  id: ++id,
  type: 'expense',
  amount: 5000,
  categoryId: 1,
  accountId: 1,
  date: '2026-12-01',
  memo,
  createdAt: id,
  ...p,
})

describe('findMatch', () => {
  it('일반 부분 일치', () => {
    expect(findMatch('점심 김치찌개', '김치')).toBe(3)
    expect(findMatch('점심 김치찌개', '된장')).toBe(-1)
    expect(findMatch('Starbucks', 'star')).toBe(0)
  })
  it('초성 검색', () => {
    expect(findMatch('김치찌개', 'ㄱㅊ')).toBe(0)
    expect(findMatch('점심 김치찌개', 'ㄱㅊㅉ')).toBe(3)
    expect(findMatch('김치찌개', '김ㅊ')).toBe(0)
    expect(findMatch('김치찌개', 'ㄴㅊ')).toBe(-1)
  })
  it('마지막 글자를 조합 중일 때', () => {
    // "카페"를 치다 보면 "캎"이 잠깐 보인다
    expect(findMatch('카페 라떼', '캎')).toBe(0)
    expect(findMatch('카레', '캎')).toBe(-1)
    // 중간 글자에는 적용하지 않는다
    expect(findMatch('카페 라떼', '캎 라')).toBe(-1)
  })
  it('공백과 대소문자 정리', () => {
    expect(findMatch('  점심   김치  ', '점심 김')).toBe(0)
    expect(findMatch('GS25', 'gs')).toBe(0)
  })
})

describe('buildMemoIndex', () => {
  it('같은 메모를 묶고 횟수·카테고리·금액을 정한다', () => {
    const idx = buildMemoIndex([
      tx('아아', { amount: 4500, categoryId: 2, date: '2026-12-01' }),
      tx(' 아아 ', { amount: 4500, categoryId: 2, date: '2026-12-03' }),
      tx('아아', { amount: 5000, categoryId: 9, date: '2026-12-05' }),
      tx('점심', { amount: 9000 }),
      tx('', {}),
      tx('아아', { type: 'income', amount: 1 }),
    ])
    const ice = idx.find((e) => e.memo === '아아' && e.type === 'expense')!
    expect(ice).toMatchObject({ count: 3, categoryId: 2, amount: 4500, lastDate: '2026-12-05' })
    expect(idx.find((e) => e.memo === '점심')).toMatchObject({ count: 1, amount: 0 })
    expect(idx).toHaveLength(3)
  })
})

describe('matchMemos', () => {
  const idx = buildMemoIndex([
    tx('점심 김치찌개', { categoryId: 1, date: '2026-12-01' }),
    tx('점심 김치찌개', { categoryId: 1, date: '2026-12-02' }),
    tx('김밥', { categoryId: 1, date: '2026-12-10' }),
    tx('편의점 김밥', { categoryId: 5, date: '2026-12-11' }),
    tx('편의점 김밥', { categoryId: 5, date: '2026-12-12' }),
    tx('편의점 김밥', { categoryId: 5, date: '2026-12-13' }),
    tx('아아', { categoryId: 2 }),
    tx('월급', { type: 'income', categoryId: 20 }),
  ])
  const memos = (q: string, categoryId?: number) =>
    matchMemos(idx, q, { type: 'expense', categoryId }).map((e) => e.memo)

  it('같은 카테고리 먼저, 그다음 앞부분이 맞는 것', () => {
    expect(memos('김', 1)).toEqual(['김밥', '점심 김치찌개', '편의점 김밥'])
    expect(memos('김')).toEqual(['김밥', '편의점 김밥', '점심 김치찌개'])
  })
  it('빈 검색어면 그 카테고리 메모만, 많이 쓴 순', () => {
    expect(memos('', 1)).toEqual(['점심 김치찌개', '김밥'])
    expect(memos('').length).toBe(4)
  })
  it('종류가 다르거나 이미 다 입력한 메모는 빼고, 개수 제한', () => {
    expect(memos('월')).toEqual([])
    expect(memos('김밥')).toEqual(['편의점 김밥'])
    expect(matchMemos(idx, '', { type: 'expense', limit: 2 })).toHaveLength(2)
  })
})
