import { describe, expect, it } from 'vitest'
import { dateInMonth, dayAfter, dayBefore, describeDay, dueDates, nextDate, skipPast, upcomingThisMonth } from './recurring'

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
