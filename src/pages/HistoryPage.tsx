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
      <MonthNav month={month} onChange={onMonthChange} />

      <div className="space-y-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="메모·카테고리 검색"
          className="w-full rounded-xl bg-white px-4 py-2.5 text-base outline-none ring-blue-500 focus:ring-2"
        />
        <div className="flex items-center gap-2">
          {(
            [
              ['all', '전체'],
              ['expense', '지출'],
              ['income', '수입'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setType(id)}
              className={`rounded-full px-3 py-1 text-sm ${
                type === id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
          <span className="ml-auto text-xs tabular-nums text-slate-500">
            {income > 0 && <span className="text-blue-600">+{formatNumber(income)} </span>}
            {expense > 0 && <span>-{formatNumber(expense)}</span>}
          </span>
        </div>
      </div>

      {txs.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
          {all.length === 0 ? '이 달에는 내역이 없어요.' : '조건에 맞는 내역이 없어요.'}
        </div>
      ) : (
        <DayList transactions={txs} onSelect={onSelect} />
      )}
    </div>
  )
}
