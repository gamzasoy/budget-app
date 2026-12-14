import { useLiveQuery } from 'dexie-react-hooks'
import { crossedLevel, effectiveBudgets, TOTAL_BUDGET } from '../lib/budget'
import { monthRange } from '../lib/date'
import { formatWon } from '../lib/money'
import { netAmount } from '../lib/summary'
import { db } from './db'
import type { Budget, Transaction } from './types'

const EMPTY: Budget[] = []

/** 이 달에 적용되는 예산 (categoryId -> 금액) */
export function useMonthBudgets(month: string): Map<number, number> {
  const rows = useLiveQuery(() => db.budgets.toArray()) ?? EMPTY
  return effectiveBudgets(rows, month)
}

/**
 * 이 달부터 적용할 예산을 저장한다. 0은 예산 없음.
 * 이전 달에서 이어받은 값과 같으면 이 달 기록을 두지 않는다.
 */
export async function saveBudgets(month: string, amounts: Map<number, number>): Promise<void> {
  await db.transaction('rw', db.budgets, async () => {
    const rows = await db.budgets.toArray()
    const inherited = effectiveBudgets(
      rows.filter((r) => r.fromMonth < month),
      month,
    )
    for (const [categoryId, amount] of amounts) {
      const existing = rows.find((r) => r.categoryId === categoryId && r.fromMonth === month)
      if (amount === (inherited.get(categoryId) ?? 0)) {
        if (existing) await db.budgets.delete(existing.id)
      } else if (existing) {
        await db.budgets.update(existing.id, { amount })
      } else {
        await db.budgets.add({ categoryId, fromMonth: month, amount })
      }
    }
  })
}

async function monthExpenses(month: string): Promise<Transaction[]> {
  const [from, to] = monthRange(month)
  return db.transactions
    .where('date')
    .between(from, to, true, true)
    .filter((t) => t.type === 'expense')
    .toArray()
}

/** 저장 직전/직후에 불러서, 예산 경계를 새로 넘었으면 알림 문구를 돌려준다. */
export async function snapshotSpending(month: string) {
  const txs = await monthExpenses(month)
  const byCat = new Map<number, number>()
  let total = 0
  for (const t of txs) {
    total += netAmount(t)
    byCat.set(t.categoryId, (byCat.get(t.categoryId) ?? 0) + netAmount(t))
  }
  return { total, byCat }
}

export async function budgetAlert(
  month: string,
  before: Awaited<ReturnType<typeof snapshotSpending>>,
  categoryId: number,
  categoryName: string,
): Promise<string | null> {
  const after = await snapshotSpending(month)
  const budgets = effectiveBudgets(await db.budgets.toArray(), month)

  const checks: [string, number, number, number][] = [
    // 이름, 전, 후, 예산 — 전체 예산을 먼저 본다
    ['이번 달 전체', before.total, after.total, budgets.get(TOTAL_BUDGET) ?? 0],
    [categoryName, before.byCat.get(categoryId) ?? 0, after.byCat.get(categoryId) ?? 0, budgets.get(categoryId) ?? 0],
  ]
  for (const [name, b, a, budget] of checks) {
    const hit = crossedLevel(b, a, budget)
    if (hit === 'over') return `🐖 ${name} 예산을 ${formatWon(a - budget)} 넘었어요!`
    if (hit === 'warn') return `🐽 ${name} 예산의 ${Math.floor((a / budget) * 100)}%를 썼어요. 조금만 아껴요!`
  }
  return null
}
