import { describe, expect, it } from 'vitest'
import type { Budget } from '../db/types'
import { budgetStatus, crossedLevel, effectiveBudgets, TOTAL_BUDGET } from './budget'

let id = 0
const b = (categoryId: number, fromMonth: string, amount: number): Budget => ({ id: ++id, categoryId, fromMonth, amount })

describe('effectiveBudgets', () => {
  const rows = [
    b(TOTAL_BUDGET, '2026-10', 500000),
    b(TOTAL_BUDGET, '2026-12', 600000),
    b(1, '2026-11', 200000),
    b(1, '2027-01', 0), // 1월부터 식비 예산 없앰
    b(2, '2027-02', 50000),
  ]
  it('정한 달부터 이어진다', () => {
    expect(effectiveBudgets(rows, '2026-09').size).toBe(0)
    expect(Object.fromEntries(effectiveBudgets(rows, '2026-10'))).toEqual({ 0: 500000 })
    expect(Object.fromEntries(effectiveBudgets(rows, '2026-11'))).toEqual({ 0: 500000, 1: 200000 })
  })
  it('나중 달에서 바꾸면 그 달부터 바뀌고 이전 달은 그대로', () => {
    expect(effectiveBudgets(rows, '2026-11').get(TOTAL_BUDGET)).toBe(500000)
    expect(effectiveBudgets(rows, '2026-12').get(TOTAL_BUDGET)).toBe(600000)
    expect(effectiveBudgets(rows, '2027-05').get(TOTAL_BUDGET)).toBe(600000)
  })
  it('0원은 예산 없음', () => {
    expect(effectiveBudgets(rows, '2027-01').has(1)).toBe(false)
    expect(effectiveBudgets(rows, '2027-02').get(2)).toBe(50000)
  })
})

describe('budgetStatus', () => {
  it('이번 달: 남은 날(오늘 포함)로 하루 예산을 나눈다', () => {
    const s = budgetStatus(300000, 500000, '2026-12', '2026-12-14')
    expect(s.remaining).toBe(200000)
    expect(s.daysLeft).toBe(18) // 14일~31일
    expect(s.perDay).toBe(11111)
    expect(s.ratio).toBeCloseTo(0.6)
    expect(s.level).toBe('ok')
    expect(s.timeRatio).toBeCloseTo(14 / 31)
  })
  it('80% 이상이면 조심, 넘으면 초과', () => {
    expect(budgetStatus(400000, 500000, '2026-12', '2026-12-14').level).toBe('warn')
    expect(budgetStatus(500000, 500000, '2026-12', '2026-12-14').level).toBe('warn')
    const over = budgetStatus(520000, 500000, '2026-12', '2026-12-14')
    expect(over.level).toBe('over')
    expect(over.remaining).toBe(-20000)
    expect(over.perDay).toBe(0)
  })
  it('지난 달, 다음 달에는 하루 예산이 없다', () => {
    const past = budgetStatus(1, 100, '2026-11', '2026-12-14')
    expect(past.perDay).toBeNull()
    expect(past.timeRatio).toBe(1)
    expect(budgetStatus(0, 100, '2027-01', '2026-12-14').timeRatio).toBe(0)
  })
})

describe('crossedLevel', () => {
  it('80%를 새로 넘으면 warn, 100%를 새로 넘으면 over', () => {
    expect(crossedLevel(70, 85, 100)).toBe('warn')
    expect(crossedLevel(85, 101, 100)).toBe('over')
    expect(crossedLevel(50, 150, 100)).toBe('over')
  })
  it('이미 넘은 상태거나 줄어들면 알리지 않는다', () => {
    expect(crossedLevel(85, 90, 100)).toBeNull()
    expect(crossedLevel(120, 130, 100)).toBeNull()
    expect(crossedLevel(90, 50, 100)).toBeNull()
    expect(crossedLevel(0, 100, 0)).toBeNull()
  })
})
