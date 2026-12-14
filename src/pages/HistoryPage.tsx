import { useState } from 'react'
import { DayList } from '../components/DayList'
import { MonthNav } from '../components/MonthNav'
import { useCategoryMap, useMonthTransactions } from '../db/hooks'
import type { Transaction, TxType } from '../db/types'
import { formatNumber } from '../lib/money'
import { summarize } from '../lib/summary'

interface Props {
  month: string
  onMonthChange: (m: string) => void
  onSelect: (tx: Transaction) => void
}

export function HistoryPage({ month, onMonthChange, onSelect }: Props) {
  const all = useMonthTransactions(month)
  const catMap = useCategoryMap()
  const [type, setType] = useState<TxType | 'all'>('all')
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const txs = all.filter((t) => {
    if (type !== 'all' && t.type !== type) return false
    if (!q) return true
    const cat = catMap.get(t.categoryId)?.name ?? ''
    return t.memo.toLowerCase().includes(q) || cat.toLowerCase().includes(q)
  })
  const { income, expense } = summarize(txs)

  return (
    <div className="space-y-4">
      <div className="space-y-3 wide:flex wide:items-center wide:gap-6 wide:space-y-0">
        <div className="wide:w-72 wide:shrink-0">
          <MonthNav month={month} onChange={onMonthChange} />
        </div>
        <label className="flex flex-1 items-center gap-2 rounded-full bg-white px-4 py-2 shadow-soft focus-within:ring-2 focus-within:ring-rose-200">
          <span aria-hidden>🔍</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="메모·카테고리 검색"
            className="w-full bg-transparent text-base outline-none placeholder:text-ink-soft/70"
          />
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        {(
          [
            ['all', '전체'],
            ['expense', '💸 지출'],
            ['income', '💰 수입'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setType(id)}
            className={`press rounded-full px-3.5 py-1.5 font-cute text-sm ${
              type === id ? 'bg-rose-400 text-white shadow-cute' : 'bg-white text-ink-soft shadow-soft'
            }`}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto text-right text-xs leading-tight tabular-nums text-ink-soft">
          {income > 0 && <span className="block text-sky-500">+{formatNumber(income)}</span>}
          {expense > 0 && <span className="block">-{formatNumber(expense)}</span>}
        </span>
      </div>

      {txs.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center shadow-soft">
          <p className="text-4xl">{all.length === 0 ? '🐷💤' : '🔍🐷'}</p>
          <p className="mt-2 font-cute text-ink-soft">
            {all.length === 0 ? '이 달에는 내역이 없어요' : '조건에 맞는 내역이 없어요'}
          </p>
        </div>
      ) : (
        <DayList transactions={txs} onSelect={onSelect} columns />
      )}
    </div>
  )
}
