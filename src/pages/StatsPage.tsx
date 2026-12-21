import { useState } from 'react'
import { TX_TYPES, txType } from '../lib/txType'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { MonthNav } from '../components/MonthNav'
import { RecurringStatsCard } from '../components/RecurringStatsCard'
import { TrendCard } from '../components/TrendCard'
import { useMonthBudgets } from '../db/budgets'
import { useCategoryMap, useMonthTransactions } from '../db/hooks'
import type { TxType } from '../db/types'
import { formatWon } from '../lib/money'
import { byCategory, summarize } from '../lib/summary'

interface Props {
  month: string
  onMonthChange: (m: string) => void
}

export function StatsPage({ month, onMonthChange }: Props) {
  const txs = useMonthTransactions(month)
  const catMap = useCategoryMap()
  const [type, setType] = useState<TxType>('expense')
  const budgets = useMonthBudgets(month)

  const shares = byCategory(txs, type)
  const totals = summarize(txs)
  const total = totals[type]
  const label = txType(type).label
  const data = shares.map((s) => {
    const c = catMap.get(s.categoryId)
    return { ...s, name: c?.name ?? '분류 없음', icon: c?.icon ?? '❔', color: c?.color ?? '#94a3b8' }
  })

  return (
    <div className="space-y-4">
      <div className="space-y-3 wide:flex wide:items-center wide:gap-6 wide:space-y-0">
        <div className="wide:w-72 wide:shrink-0">
          <MonthNav month={month} onChange={onMonthChange} />
        </div>
        <div className="flex rounded-full bg-card p-1 shadow-soft wide:w-72">
          {TX_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={type === t.id}
              onClick={() => setType(t.id)}
              className={`press flex-1 rounded-full py-2 font-cute ${
                type === t.id ? `${t.button} text-white` : 'text-ink-soft'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      <TrendCard month={month} type={type} onMonthChange={onMonthChange} />

      {data.length === 0 ? (
        <div className="rounded-3xl bg-card p-8 text-center shadow-soft">
          <p className="text-4xl">📊🐷</p>
          <p className="mt-2 font-cute text-ink-soft">이 달의 {label} 내역이 없어요</p>
        </div>
      ) : (
        <div className="space-y-4 wide:grid wide:grid-cols-2 wide:items-start wide:gap-6 wide:space-y-0">
          <section className="relative rounded-[28px] bg-card p-4 shadow-soft">
            <div className="h-56 short:h-48 wide:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="total"
                    nameKey="name"
                    innerRadius="60%"
                    outerRadius="95%"
                    paddingAngle={data.length > 1 ? 3 : 0}
                    cornerRadius={8}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {data.map((d) => (
                      <Cell key={d.categoryId} fill={d.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl">{type === 'income' ? '🪙' : '🐷'}</span>
              <span className="font-cute text-xs text-ink-soft">총 {label}</span>
              <span className="font-cute text-xl tabular-nums">{formatWon(total)}</span>
            </div>
          </section>

          <section className="rounded-[28px] bg-card p-2 shadow-soft">
            {data.map((d, i) => (
              <div key={d.categoryId} className="flex items-center gap-3 rounded-2xl px-2.5 py-2.5">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xl"
                  style={{ backgroundColor: `${d.color}26` }}
                >
                  {d.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">
                      {i < 3 && <span className="mr-1">{['🥇', '🥈', '🥉'][i]}</span>}
                      {d.name}
                      <span className="ml-1.5 text-xs text-ink-soft">{d.count}건</span>
                    </span>
                    <span className="shrink-0 font-cute tabular-nums">{formatWon(d.total)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-rose-50">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(d.ratio * 100, 3)}%`, backgroundColor: d.color }}
                      />
                    </div>
                    <span className="w-9 text-right font-cute text-xs tabular-nums text-ink-soft">
                      {Math.round(d.ratio * 100)}%
                    </span>
                  </div>
                  {type === 'expense' && budgets.has(d.categoryId) && (
                    <p
                      className={`mt-1 font-cute text-[11px] ${
                        d.total > budgets.get(d.categoryId)! ? 'text-rose-500' : 'text-ink-soft'
                      }`}
                    >
                      🎯 예산 {formatWon(budgets.get(d.categoryId)!)}의{' '}
                      {Math.round((d.total / budgets.get(d.categoryId)!) * 100)}%
                    </p>
                  )}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      <RecurringStatsCard month={month} type={type} transactions={txs} total={total} />
    </div>
  )
}
