import { useState } from 'react'
import { CalendarView } from '../components/CalendarView'
import { DayList } from '../components/DayList'
import { SearchView } from '../components/SearchView'
import { MonthNav } from '../components/MonthNav'
import { useCategoryMap, useMonthTransactions } from '../db/hooks'
import type { Transaction, TxType } from '../db/types'
import { formatNumber } from '../lib/money'
import { summarize } from '../lib/summary'

interface Props {
  month: string
  onMonthChange: (m: string) => void
  onSelect: (tx: Transaction) => void
  onAdd: (date: string) => void
  onToast?: (message: string) => void
}

type View = 'list' | 'calendar' | 'search'
const VIEW_KEY = 'budget-app:historyView'

export function HistoryPage({ month, onMonthChange, onSelect, onAdd, onToast }: Props) {
  // 마지막으로 본 방식(목록/달력)을 기억한다.
  const [view, setViewState] = useState<View>(() =>
    (['calendar', 'search'] as const).find((v) => v === localStorage.getItem(VIEW_KEY)) ?? 'list',
  )
  const setView = (v: View) => {
    setViewState(v)
    localStorage.setItem(VIEW_KEY, v)
  }
  const all = useMonthTransactions(month)
  const [query, setQuery] = useState('')

  return (
    <div className="space-y-4">
      <div className="space-y-3 wide:flex wide:items-center wide:gap-6 wide:space-y-0">
        <div className="wide:w-72 wide:shrink-0">
          {view === 'search' ? (
            <h1 className="flex h-9 items-center gap-2 px-1 font-cute text-xl">🔎 기간 검색</h1>
          ) : (
            <MonthNav month={month} onChange={onMonthChange} />
          )}
        </div>
        <div className="flex rounded-full bg-card p-1 shadow-soft wide:order-last wide:w-80 wide:shrink-0">
          {(
            [
              ['list', '📋 목록'],
              ['calendar', '📅 달력'],
              ['search', '🔎 검색'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              aria-pressed={view === id}
              className={`press flex-1 rounded-full py-1.5 font-cute text-sm ${
                view === id ? 'bg-rose-400 text-white' : 'text-ink-soft'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {view === 'list' ? (
          <label className="flex flex-1 items-center gap-2 rounded-full bg-card px-4 py-2 shadow-soft focus-within:ring-2 focus-within:ring-rose-200">
            <span aria-hidden>🔍</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="메모·카테고리 검색"
              className="w-full bg-transparent text-base outline-none placeholder:text-ink-soft/70"
            />
          </label>
        ) : (
          <div className="hidden flex-1 wide:block" />
        )}
      </div>

      {view === 'search' ? (
        <SearchView onSelect={onSelect} onToast={onToast} />
      ) : view === 'calendar' ? (
        <CalendarView month={month} transactions={all} onSelect={onSelect} onAdd={onAdd} />
      ) : (
        <ListView all={all} query={query} onSelect={onSelect} />
      )}
    </div>
  )
}

interface ListProps {
  all: Transaction[]
  query: string
  onSelect: (tx: Transaction) => void
}

function ListView({ all, query, onSelect }: ListProps) {
  const catMap = useCategoryMap()
  const [type, setType] = useState<TxType | 'all'>('all')

  const q = query.trim().toLowerCase()
  const txs = all.filter((t) => {
    if (type !== 'all' && t.type !== type) return false
    if (!q) return true
    const cat = catMap.get(t.categoryId)?.name ?? ''
    return t.memo.toLowerCase().includes(q) || cat.toLowerCase().includes(q)
  })
  const { income, expense, saving } = summarize(txs)

  return (
    <>
      <div className="flex items-center gap-1">
        {(
          [
            ['all', '전체'],
            ['expense', '💸 지출'],
            ['income', '💰 수입'],
            ['saving', '🐷 저축'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={type === id}
            onClick={() => setType(id)}
            className={`press shrink-0 rounded-full px-2.5 py-1.5 font-cute text-sm ${
              type === id ? 'bg-rose-400 text-white shadow-cute' : 'bg-card text-ink-soft shadow-soft'
            }`}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto text-right text-xs leading-tight tabular-nums text-ink-soft">
          {income > 0 && <span className="block text-sky-500">+{formatNumber(income)}</span>}
          {expense > 0 && <span className="block">-{formatNumber(expense)}</span>}
          {saving > 0 && <span className="block text-emerald-600">🐷{formatNumber(saving)}</span>}
        </span>
      </div>

      {txs.length === 0 ? (
        <div className="rounded-3xl bg-card p-8 text-center shadow-soft">
          <p className="text-4xl">{all.length === 0 ? '🐷💤' : '🔍🐷'}</p>
          <p className="mt-2 font-cute text-ink-soft">
            {all.length === 0 ? '이 달에는 내역이 없어요' : '조건에 맞는 내역이 없어요'}
          </p>
        </div>
      ) : (
        <DayList transactions={txs} onSelect={onSelect} columns />
      )}
    </>
  )
}
