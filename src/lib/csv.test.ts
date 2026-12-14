import { describe, expect, it } from 'vitest'
import type { Account, Category, Transaction } from '../db/types'
import { csvCell, csvFileName, toCsv, transactionRows } from './csv'

const cat = (id: number, name: string) => [id, { id, name } as Category] as const
const catMap = new Map([cat(1, '식비'), cat(2, '월급')])
const accMap = new Map([[1, { id: 1, name: '카드' } as Account]])
const tx = (p: Partial<Transaction>): Transaction => ({
  id: 1,
  type: 'expense',
  amount: 1000,
  categoryId: 1,
  accountId: 1,
  date: '2026-12-01',
  memo: '',
  createdAt: 1,
  ...p,
})

describe('csvCell', () => {
  it('쉼표·따옴표·줄바꿈은 따옴표로 감싼다', () => {
    expect(csvCell('김밥, 라면')).toBe('"김밥, 라면"')
    expect(csvCell('그 "맛집"')).toBe('"그 ""맛집"""')
    expect(csvCell('a\nb')).toBe('"a\nb"')
    expect(csvCell('평범')).toBe('평범')
    expect(csvCell(4500)).toBe('4500')
  })
  it('수식처럼 보이는 글자는 막는다', () => {
    expect(csvCell('=1+1')).toBe("'=1+1")
    expect(csvCell('-할인')).toBe("'-할인")
    expect(csvCell('@누구')).toBe("'@누구")
  })
})

describe('toCsv', () => {
  it('BOM + CRLF', () => {
    expect(toCsv([['a', 1], ['b', 2]])).toBe('﻿a,1\r\nb,2\r\n')
  })
})

describe('transactionRows', () => {
  it('오래된 순, 지출·수입 칸 분리, 이름으로 바꿈', () => {
    const rows = transactionRows(
      [
        tx({ id: 2, date: '2026-12-05', amount: 9000, memo: '점심' }),
        tx({ id: 3, date: '2026-12-01', createdAt: 5, type: 'income', categoryId: 2, amount: 3000000, recurringId: 7 }),
        tx({ id: 4, date: '2026-12-01', createdAt: 2, categoryId: 99, accountId: 99 }),
        tx({ id: 5, date: '2026-12-06', type: 'saving', categoryId: 99, amount: 300000 }),
      ],
      catMap,
      accMap,
    )
    expect(rows).toEqual([
      ['날짜', '구분', '카테고리', '메모', '지출', '수입', '저축', '결제수단', '고정지출'],
      ['2026-12-01', '지출', '', '', 1000, '', '', '', ''],
      ['2026-12-01', '수입', '월급', '', '', 3000000, '', '카드', 'O'],
      ['2026-12-05', '지출', '식비', '점심', 9000, '', '', '카드', ''],
      ['2026-12-06', '저축', '', '', '', '', 300000, '카드', ''],
    ])
  })
})

describe('csvFileName', () => {
  it('실제 거래 기간으로 이름을 짓는다', () => {
    expect(csvFileName([tx({ date: '2026-12-31' }), tx({ date: '2026-01-02' })])).toBe('budget-20260102-20261231.csv')
    expect(csvFileName([tx({ date: '2026-12-14' })])).toBe('budget-20261214.csv')
    expect(csvFileName([])).toBe('budget.csv')
  })
})

describe('환급', () => {
  it('구분은 환급, 지출 칸에 음수', () => {
    const rows = transactionRows([tx({ amount: 3000, refund: true })], catMap, accMap)
    expect(rows[1].slice(1, 7)).toEqual(['환급', '식비', '', -3000, '', ''])
  })
})
