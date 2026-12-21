import { describe, expect, it } from 'vitest'
import type { Recurring, Transaction } from '../db/types'
import { dateInMonth, dayAfter, dayBefore, describeDay, dueDates, nextDate, skipPast, recurringReport, upcomingThisMonth } from './recurring'

describe('dateInMonth', () => {
  it('짧은 달은 마지막 날로', () => {
    expect(dateInMonth('2026-12', 25)).toBe('2026-12-25')
    expect(dateInMonth('2026-02', 31)).toBe('2026-02-28')
    expect(dateInMonth('2028-02', 30)).toBe('2028-02-29')
    expect(dateInMonth('2026-04', 31)).toBe('2026-04-30')
  })
})

describe('dueDates', () => {
  it('처음 등록: 시작일부터 오늘까지', () => {
    expect(dueDates({ day: 5, startDate: '2026-12-01', lastDate: null }, '2026-12-14')).toEqual(['2026-12-05'])
    // 오늘 등록했고 5일은 지났으면(시작일이 오늘) 이번 달은 없음
    expect(dueDates({ day: 5, startDate: '2026-12-14', lastDate: null }, '2026-12-14')).toEqual([])
    // 오늘이 그 날이면 적는다
    expect(dueDates({ day: 14, startDate: '2026-12-14', lastDate: null }, '2026-12-14')).toEqual(['2026-12-14'])
  })
  it('앱을 몇 달 안 열었으면 밀린 것까지', () => {
    expect(dueDates({ day: 25, startDate: '2026-09-01', lastDate: '2026-09-25' }, '2026-12-26')).toEqual([
      '2026-10-25', '2026-11-25', '2026-12-25',
    ])
  })
  it('이미 적은 건 다시 적지 않는다', () => {
    expect(dueDates({ day: 25, startDate: '2026-09-01', lastDate: '2026-12-25' }, '2026-12-31')).toEqual([])
  })
  it('말일 규칙은 연도를 넘어 달마다 마지막 날', () => {
    expect(dueDates({ day: 31, startDate: '2026-11-01', lastDate: null }, '2027-03-01')).toEqual([
      '2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28',
    ])
  })
})

describe('nextDate', () => {
  it('오늘 이후 아직 안 적은 첫 날짜', () => {
    expect(nextDate({ day: 25, startDate: '2026-01-01', lastDate: '2026-11-25' }, '2026-12-14')).toBe('2026-12-25')
    expect(nextDate({ day: 5, startDate: '2026-01-01', lastDate: '2026-12-05' }, '2026-12-14')).toBe('2027-01-05')
    expect(nextDate({ day: 14, startDate: '2026-01-01', lastDate: '2026-11-14' }, '2026-12-14')).toBe('2026-12-14')
    // 시작일이 미래면 그 뒤 첫 날짜
    expect(nextDate({ day: 1, startDate: '2027-03-15', lastDate: null }, '2026-12-14')).toBe('2027-04-01')
  })
})

describe('skipPast', () => {
  it('지난 날짜는 건너뛰고 오늘 것은 남긴다', () => {
    expect(skipPast('2026-11-25', '2026-12-14')).toBe('2026-12-13')
    expect(skipPast(null, '2027-01-01')).toBe('2026-12-31')
    // 이미 더 뒤까지 적었으면 그대로
    expect(skipPast('2026-12-20', '2026-12-14')).toBe('2026-12-20')
  })
  it('바꾼 뒤 소급해서 적지 않는다', () => {
    const last = skipPast('2026-11-25', '2026-12-14')
    expect(dueDates({ day: 5, startDate: '2026-01-01', lastDate: last }, '2026-12-14')).toEqual([])
  })
})

describe('helpers', () => {
  it('하루 앞뒤, 설명', () => {
    expect(dayAfter('2026-12-31')).toBe('2027-01-01')
    expect(dayBefore('2026-03-01')).toBe('2026-02-28')
    expect(describeDay(25)).toBe('매달 25일')
    expect(describeDay(31)).toBe('매달 말일')
  })
  it('이번 달 남은 것만, 날짜순, 멈춘 건 빼고', () => {
    const rules = [
      { id: 1, day: 25, startDate: '2026-01-01', lastDate: '2026-11-25', paused: false },
      { id: 2, day: 5, startDate: '2026-01-01', lastDate: '2026-12-05', paused: false },
      { id: 3, day: 20, startDate: '2026-01-01', lastDate: '2026-11-20', paused: false },
      { id: 4, day: 28, startDate: '2026-01-01', lastDate: '2026-11-28', paused: true },
    ]
    expect(upcomingThisMonth(rules, '2026-12-14').map((u) => [u.rule.id, u.date])).toEqual([
      [3, '2026-12-20'],
      [1, '2026-12-25'],
    ])
  })
})

describe('recurringReport', () => {
  const rule = (p: Partial<Recurring>): Recurring => ({
    id: 1, type: 'expense', amount: 13500, categoryId: 1, accountId: 1, memo: '넷플릭스',
    day: 18, startDate: '2026-11-01', lastDate: null, paused: false, createdAt: 0, ...p,
  })
  const tx = (p: Partial<Transaction>): Transaction => ({
    id: 0, date: '2026-12-18', amount: 13500, type: 'expense', categoryId: 1, accountId: 1,
    memo: '넷플릭스', createdAt: 0, ...p,
  })
  const rules = [
    rule({ id: 1, lastDate: '2026-12-18' }),
    rule({ id: 2, memo: '월세', amount: 500000, day: 25, lastDate: '2026-11-25' }),
    rule({ id: 3, memo: '멈춘 것', day: 28, paused: true }),
    rule({ id: 4, type: 'saving', memo: '적금', amount: 300000, day: 10, lastDate: '2026-12-10' }),
  ]
  const txs = [
    tx({ recurringId: 1 }),
    tx({ recurringId: 4, type: 'saving', amount: 300000, date: '2026-12-10' }),
    tx({ amount: 9000, memo: '점심' }), // 고정지출이 아닌 거래
    tx({ recurringId: 9, memo: '지운 규칙', amount: 1000, date: '2026-12-02' }),
  ]

  it('이번 달: 적힌 것 + 남은 예정, 종류별로', () => {
    const r = recurringReport(txs, rules, '2026-12', 'expense', '2026-12-21')
    expect(r.items.map((i) => [i.recurringId, i.dates, i.upcoming])).toEqual([
      [9, ['2026-12-02'], false],
      [1, ['2026-12-18'], false],
      [2, ['2026-12-25'], true],
    ])
    expect(r.items[0].rule).toBeUndefined()
    expect(r).toMatchObject({ done: 14500, upcoming: 500000 })
    expect(recurringReport(txs, rules, '2026-12', 'saving', '2026-12-21')).toMatchObject({ done: 300000, upcoming: 0 })
  })

  it('지난달은 적힌 것만, 다음 달은 모두 예정', () => {
    expect(recurringReport(txs, rules, '2026-11', 'expense', '2026-12-21').items).toEqual([])
    const next = recurringReport([], rules, '2027-01', 'expense', '2026-12-21')
    expect(next.items.map((i) => [i.recurringId, i.dates[0]])).toEqual([[1, '2027-01-18'], [2, '2027-01-25']])
    expect(next.done).toBe(0)
  })

  it('한 달에 여러 번 적혔으면 합친다', () => {
    const r = recurringReport(
      [tx({ recurringId: 1 }), tx({ recurringId: 1, date: '2026-12-01' })],
      rules,
      '2026-12',
      'expense',
      '2026-12-21',
    )
    expect(r.items[0]).toMatchObject({ amount: 27000, dates: ['2026-12-01', '2026-12-18'] })
  })
})
