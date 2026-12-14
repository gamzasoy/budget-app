import { useMonthBudgets } from '../db/budgets'
import { useCategoryMap } from '../db/hooks'
import type { Transaction } from '../db/types'
import { budgetStatus, TOTAL_BUDGET, type BudgetStatus } from '../lib/budget'
import { today } from '../lib/date'
import { formatNumber, formatWon } from '../lib/money'
import { byCategory, summarize } from '../lib/summary'
import { BudgetBar } from './BudgetBar'

interface Props {
  month: string
  transactions: Transaction[]
  onEdit: () => void
}

function totalMessage(s: BudgetStatus): string {
  if (s.level === 'over') return `예산을 ${formatWon(-s.remaining)} 넘었어요 🥲`
  if (s.timeRatio === 0) return '아직 시작 전인 달이에요 🌱'
  if (s.perDay === null) return s.level === 'warn' ? '아슬아슬하게 지켰어요! 😮‍💨' : '예산 안에서 잘 썼어요! 🎉'
  if (s.ratio > s.timeRatio + 0.1) return `조금 빠르게 쓰고 있어요. 하루 ${formatWon(s.perDay)}씩만! 🐾`
  return `하루에 ${formatWon(s.perDay)}씩 쓸 수 있어요 🍀`
}

export function BudgetCard({ month, transactions, onEdit }: Props) {
  const budgets = useMonthBudgets(month)
  const catMap = useCategoryMap()
  const todayKey = today()

  const totalBudget = budgets.get(TOTAL_BUDGET)
  const spentByCat = new Map(byCategory(transactions, 'expense').map((c) => [c.categoryId, c.total]))
  const catRows = [...budgets]
    .filter(([cid]) => cid !== TOTAL_BUDGET && catMap.has(cid))
    .map(([cid, amount]) => ({
      category: catMap.get(cid)!,
      status: budgetStatus(spentByCat.get(cid) ?? 0, amount, month, todayKey),
    }))
    .sort((a, b) => b.status.ratio - a.status.ratio)

  if (totalBudget === undefined && catRows.length === 0) {
    return (
      <button
        type="button"
        onClick={onEdit}
        className="press flex w-full items-center gap-3 rounded-3xl border-2 border-dashed border-rose-200 bg-white/60 p-4 text-left"
      >
        <span className="text-3xl">🎯</span>
        <span className="flex-1">
          <span className="block font-cute text-rose-500">이번 달 예산을 정해볼까요?</span>
          <span className="block text-xs text-ink-soft">한 번 정하면 다음 달에도 이어져요</span>
        </span>
        <span className="font-cute text-rose-400">›</span>
      </button>
    )
  }

  const total =
    totalBudget !== undefined ? budgetStatus(summarize(transactions).expense, totalBudget, month, todayKey) : null

  return (
    <section className="rounded-[28px] bg-white p-4 shadow-soft">
      <div className="flex items-center justify-between">
        <h2 className="font-cute text-lg">🎯 예산</h2>
        <button
          type="button"
          onClick={onEdit}
          className="press rounded-full bg-rose-50 px-3 py-1 font-cute text-sm text-rose-500"
        >
          수정
        </button>
      </div>

      {total && (
        <div className="mt-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-cute text-2xl tabular-nums">{formatWon(total.spent)}</span>
            <span className="font-cute text-sm tabular-nums text-ink-soft">/ {formatWon(total.budget)}</span>
          </div>
          <div className="mt-2">
            <BudgetBar ratio={total.ratio} level={total.level} timeRatio={total.timeRatio} thick />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
            <span
              className={`font-cute ${
                total.level === 'over' ? 'text-rose-500' : total.level === 'warn' ? 'text-amber-600' : 'text-emerald-600'
              }`}
            >
              {totalMessage(total)}
            </span>
            <span className="shrink-0 font-cute tabular-nums text-ink-soft">{Math.round(total.ratio * 100)}%</span>
          </div>
        </div>
      )}

      {catRows.length > 0 && (
        <ul className={`space-y-2.5 ${total ? 'mt-4 border-t border-dashed border-rose-100 pt-3' : 'mt-3'}`}>
          {catRows.map(({ category: c, status: s }) => (
            <li key={c.id} className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base"
                style={{ backgroundColor: `${c.color}26` }}
              >
                {c.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate">
                    {c.name}
                    {s.level === 'over' && <span className="ml-1">🚨</span>}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-ink-soft">
                    <span className={s.level === 'over' ? 'font-semibold text-rose-500' : 'text-ink'}>
                      {formatNumber(s.spent)}
                    </span>{' '}
                    / {formatNumber(s.budget)}
                  </span>
                </div>
                <div className="mt-1">
                  <BudgetBar ratio={s.ratio} level={s.level} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
