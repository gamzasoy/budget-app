import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { MonthNav } from '../components/MonthNav'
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

  const shares = byCategory(txs, type)
  const totals = summarize(txs)
  const total = type === 'expense' ? totals.expense : totals.income
  const data = shares.map((s) => {
    const c = catMap.get(s.categoryId)
    return { ...s, name: c?.name ?? '분류 없음', icon: c?.icon ?? '❔', color: c?.color ?? '#94a3b8' }
  })

  return (
    <div className="space-y-4">
      <MonthNav month={month} onChange={onMonthChange} />

      <div className="flex rounded-full bg-white p-1 text-sm font-semibold">
        {(['expense', 'income'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`flex-1 rounded-full py-2 ${type === t ? 'bg-slate-900 text-white' : 'text-slate-500'}`}
          >
            {t === 'expense' ? '지출' : '수입'}
          </button>
        ))}
      </div>

      {data.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
          이 달의 {type === 'expense' ? '지출' : '수입'} 내역이 없어요.
        </div>
      ) : (
        <>
          <section className="relative rounded-3xl bg-white p-4">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="total"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="95%"
                    paddingAngle={data.length > 1 ? 2 : 0}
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
              <span className="text-xs text-slate-500">총 {type === 'expense' ? '지출' : '수입'}</span>
              <span className="text-lg font-bold tabular-nums">{formatWon(total)}</span>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl bg-white">
            {data.map((d) => (
              <div key={d.categoryId} className="flex items-center gap-3 px-4 py-3">
                <span className="text-xl">{d.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">
                      {d.name}
                      <span className="ml-1.5 text-xs text-slate-400">{d.count}건</span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatWon(d.total)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${d.ratio * 100}%`, backgroundColor: d.color }}
                      />
                    </div>
                    <span className="w-10 text-right text-xs tabular-nums text-slate-500">
                      {Math.round(d.ratio * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  )
}
