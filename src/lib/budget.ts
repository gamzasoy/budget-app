import type { Budget } from '../db/types'
import { monthRange } from './date'

/** 전체 예산을 나타내는 categoryId */
export const TOTAL_BUDGET = 0

/** 이 비율을 넘으면 "조심" 상태 */
export const WARN_RATIO = 0.8

/**
 * 예산은 정한 달부터 계속 이어진다.
 * 카테고리마다 fromMonth <= month 인 것 중 가장 최근 값을 쓴다. 0원은 "예산 없음".
 */
export function effectiveBudgets(rows: Budget[], month: string): Map<number, number> {
  const latest = new Map<number, Budget>()
  for (const b of rows) {
    if (b.fromMonth > month) continue
    const cur = latest.get(b.categoryId)
    if (!cur || b.fromMonth > cur.fromMonth) latest.set(b.categoryId, b)
  }
  const out = new Map<number, number>()
  for (const [cid, b] of latest) if (b.amount > 0) out.set(cid, b.amount)
  return out
}

export type BudgetLevel = 'ok' | 'warn' | 'over'

export interface BudgetStatus {
  budget: number
  spent: number
  remaining: number // 음수면 초과
  ratio: number // spent / budget
  level: BudgetLevel
  /** 이 달에서 지난 날의 비율(0~1). 페이스 표시용 */
  timeRatio: number
  /** 이번 달일 때 남은 날 동안 하루에 쓸 수 있는 돈 */
  perDay: number | null
  daysLeft: number | null
}

export function levelOf(spent: number, budget: number): BudgetLevel {
  if (spent > budget) return 'over'
  if (spent >= budget * WARN_RATIO) return 'warn'
  return 'ok'
}

/** todayKey: 'YYYY-MM-DD' (테스트를 위해 주입) */
export function budgetStatus(spent: number, budget: number, month: string, todayKey: string): BudgetStatus {
  const [, last] = monthRange(month)
  const lastDay = Number(last.slice(8))
  const todayMonth = todayKey.slice(0, 7)

  let timeRatio: number
  let daysLeft: number | null = null
  if (todayMonth > month) timeRatio = 1
  else if (todayMonth < month) timeRatio = 0
  else {
    const day = Number(todayKey.slice(8))
    timeRatio = day / lastDay
    daysLeft = lastDay - day + 1 // 오늘 포함
  }

  const remaining = budget - spent
  return {
    budget,
    spent,
    remaining,
    ratio: budget > 0 ? spent / budget : 0,
    level: levelOf(spent, budget),
    timeRatio,
    daysLeft,
    perDay: daysLeft ? Math.max(Math.floor(remaining / daysLeft), 0) : null,
  }
}

/** 저장 전후로 경계(80%, 100%)를 새로 넘었는지 */
export function crossedLevel(before: number, after: number, budget: number): 'warn' | 'over' | null {
  if (budget <= 0 || after <= before) return null
  if (before <= budget && after > budget) return 'over'
  if (before < budget * WARN_RATIO && after >= budget * WARN_RATIO) return 'warn'
  return null
}
