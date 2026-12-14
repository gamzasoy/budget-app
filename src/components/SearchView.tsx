import { useState } from 'react'
import { useAccountMap, useCategories, useCategoryMap, useRangeTransactions } from '../db/hooks'
import type { Transaction, TxType } from '../db/types'
import { formatDayFull, today } from '../lib/date'
import { formatNumber, formatWon } from '../lib/money'
import {
  filterTransactions,
  normalizeRange,
  presetRange,
  PRESETS,
  sortTransactions,
  type Preset,
  type Sort,
} from '../lib/search'
import { summarize } from '../lib/summary'
import { exportCsv } from '../db/backupIo'
import { DayList } from './DayList'
import { TransactionRow } from './TransactionRow'

const PAGE = 200

interface Props {
  onSelect: (tx: Transaction) => void
  onToast?: (message: string) => void
}

const chip = (on: boolean) =>
  `press shrink-0 rounded-full px-3 py-1.5 font-cute text-sm ${
    on ? 'bg-rose-400 text-white shadow-cute' : 'bg-card text-ink-soft shadow-soft'
  }`

export function SearchView({ onSelect, onToast }: Props) {
  const todayKey = today()
  const categories = useCategories()
  const catMap = useCategoryMap()
  const accMap = useAccountMap()

  const [preset, setPreset] = useState<Preset>('last3')
  const [customFrom, setCustomFrom] = useState(() => presetRange('thisMonth', todayKey)![0])
  const [customTo, setCustomTo] = useState(todayKey)
  const [query, setQuery] = useState('')
  const [type, setType] = useState<TxType | 'all'>('all')
  const [categoryIds, setCategoryIds] = useState<Set<number>>(new Set())
  const [sort, setSort] = useState<Sort>('date')
  const [shown, setShown] = useState(PAGE)

  const [from, to] = presetRange(preset, todayKey) ?? normalizeRange(customFrom, customTo)
  const inRange = useRangeTransactions(from, to)
  const results = sortTransactions(filterTransactions(inRange, { query, type, categoryIds }, catMap, accMap), sort)
  const { income, expense, saving } = summarize(results)

  // 고를 수 있는 카테고리: 지출 → 수입으로 묶는다. 숨긴 카테고리도 지난 기록을 찾을 수 있게 보여준다.
  const catGroups = (
    [
      ['expense', '지출'],
      ['income', '수입'],
      ['saving', '저축'],
    ] as const
  )
    .filter(([t]) => type === 'all' || type === t)
    .map(([t, label]) => ({
      type: t,
      label,
      cats: (categories ?? []).filter((c) => c.type === t),
    }))
  const swapped = preset === 'custom' && customFrom !== '' && customTo !== '' && customFrom > customTo
  const toggleCat = (id: number) => {
    setCategoryIds((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
    setShown(PAGE)
  }
  const changeType = (t: TxType | 'all') => {
    setType(t)
    // 다른 유형의 카테고리는 선택에서 뺀다
    setCategoryIds((s) => new Set([...s].filter((id) => t === 'all' || catMap.get(id)?.type === t)))
    setShown(PAGE)
  }
  const reset = () => {
    setQuery('')
    changeType('all')
    setCategoryIds(new Set())
    setPreset('last3')
    setSort('date')
  }
  const filtered = query !== '' || type !== 'all' || categoryIds.size > 0 || preset !== 'last3'

  const visible = results.slice(0, shown)
  const [exporting, setExporting] = useState(false)

  async function onExport() {
    setExporting(true)
    try {
      const r = await exportCsv(results)
      if (r === 'downloaded') onToast?.(`📊 ${formatNumber(results.length)}건을 CSV 파일로 저장했어요`)
    } catch (e) {
      alert(`내보내기 실패: ${(e as Error).message}`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4 wide:grid wide:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] wide:items-start wide:gap-6 wide:space-y-0">
      <section className="space-y-3 rounded-[28px] bg-card p-4 shadow-soft wide:sticky wide:top-6">
        <label className="flex items-center gap-2 rounded-full bg-cream px-4 py-2 focus-within:ring-2 focus-within:ring-rose-200">
          <span aria-hidden>🔍</span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setShown(PAGE)
            }}
            placeholder="메모·카테고리·결제수단"
            className="w-full bg-transparent text-base outline-none placeholder:text-ink-soft/70"
          />
        </label>

        <div>
          <p className="mb-1.5 px-1 font-cute text-xs text-ink-soft">📆 기간</p>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={preset === p.id}
                onClick={() => {
                  setPreset(p.id)
                  setShown(PAGE)
                }}
                className={chip(preset === p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {preset === 'custom' ? (
            <div className="mt-2 flex items-center gap-1.5">
              <input
                type="date"
                aria-label="시작일"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="min-w-0 flex-1 rounded-2xl bg-cream px-2.5 py-2 outline-none"
              />
              <span className="font-cute text-ink-soft">~</span>
              <input
                type="date"
                aria-label="종료일"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="min-w-0 flex-1 rounded-2xl bg-cream px-2.5 py-2 outline-none"
              />
            </div>
          ) : null}
          {swapped && (
            <p className="mt-1.5 px-1 font-cute text-xs text-amber-600">🐽 시작일이 더 늦어서 순서를 바꿔 찾았어요</p>
          )}
          {preset === 'custom'
            ? null
            : preset !== 'all' && (
                <p className="mt-1.5 px-1 text-xs tabular-nums text-ink-soft">
                  {formatDayFull(from, todayKey)} ~ {formatDayFull(to, todayKey)}
                </p>
              )}
        </div>

        <div>
          <p className="mb-1.5 px-1 font-cute text-xs text-ink-soft">🏷 종류</p>
          <div className="flex flex-wrap gap-1.5">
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
                onClick={() => changeType(id)}
                className={chip(type === id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 px-1 font-cute text-xs text-ink-soft">
            🍭 카테고리 <span className="text-[11px]">(여러 개 고를 수 있어요)</span>
          </p>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 wide:flex-wrap wide:overflow-visible">
            {catGroups.map((g) => [
              type === 'all' && (
                <span
                  key={`label-${g.type}`}
                  className={`flex shrink-0 items-center px-1 font-cute text-[11px] ${
                    g.type === 'expense' ? 'text-rose-400' : g.type === 'income' ? 'text-sky-500' : 'text-emerald-600'
                  }`}
                >
                  {g.label}
                </span>
              ),
              ...g.cats.map((c) => {
                const on = categoryIds.has(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleCat(c.id)}
                    className={`press flex shrink-0 items-center gap-1 rounded-full border-2 px-2.5 py-1 font-cute text-sm ${
                      on ? 'border-current' : 'border-transparent bg-cream text-ink-soft'
                    } ${c.hidden && !on ? 'opacity-60' : ''}`}
                    style={on ? { color: c.color, backgroundColor: `${c.color}1f` } : undefined}
                  >
                    <span>{c.icon}</span>
                    <span className={on ? 'text-ink' : ''}>{c.name}</span>
                  </button>
                )
              }),
            ])}
          </div>
        </div>

        {filtered && (
          <button type="button" onClick={reset} className="press w-full font-cute text-sm text-rose-400">
            ↺ 조건 처음으로
          </button>
        )}
      </section>

      <div className="space-y-3">
        <section className="flex items-center gap-3 rounded-3xl bg-gradient-to-br from-rose-100 to-amber-50 px-4 py-3 shadow-soft">
          <div className="min-w-0 flex-1">
            <p className="font-cute text-lg">🔎 {formatNumber(results.length)}건 찾았어요</p>
            <p className="space-x-2 text-sm tabular-nums">
              {expense > 0 && <span>지출 {formatWon(expense)}</span>}
              {income > 0 && <span className="text-sky-600">수입 {formatWon(income)}</span>}
              {saving > 0 && <span className="text-emerald-600">저축 {formatWon(saving)}</span>}
            </p>
            {results.length > 0 && (
              <button
                type="button"
                onClick={onExport}
                disabled={exporting}
                className="press mt-1.5 rounded-full bg-card/80 px-3 py-1 font-cute text-xs text-emerald-700 shadow-soft disabled:opacity-50"
              >
                📊 이 내역 엑셀(CSV)로 저장
              </button>
            )}
          </div>
          <div className="flex shrink-0 flex-col gap-1">
            {(
              [
                ['date', '최신순'],
                ['amount', '금액순'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={sort === id}
                onClick={() => setSort(id)}
                className={`press rounded-full px-2.5 py-0.5 font-cute text-xs ${
                  sort === id ? 'bg-ink text-cream' : 'bg-card/70 text-ink-soft'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {results.length === 0 ? (
          <div className="rounded-3xl bg-card p-8 text-center shadow-soft">
            <p className="text-4xl">🔍🐷</p>
            <p className="mt-2 font-cute text-ink-soft">조건에 맞는 내역이 없어요</p>
          </div>
        ) : sort === 'date' ? (
          <DayList transactions={visible} onSelect={onSelect} fullDate />
        ) : (
          <section className="rounded-3xl bg-card p-1.5 shadow-soft">
            {visible.map((tx, i) => (
              <div key={tx.id} className="flex items-center">
                <span className="w-6 shrink-0 text-center font-cute text-xs text-ink-soft">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <TransactionRow
                    tx={tx}
                    category={catMap.get(tx.categoryId)}
                    account={accMap.get(tx.accountId)}
                    dateLabel={formatDayFull(tx.date, todayKey)}
                    onClick={() => onSelect(tx)}
                  />
                </div>
              </div>
            ))}
          </section>
        )}

        {results.length > shown && (
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE)}
            className="press w-full rounded-2xl bg-card py-3 font-cute text-rose-400 shadow-soft"
          >
            더 보기 ({formatNumber(results.length - shown)}건 남음)
          </button>
        )}
      </div>
    </div>
  )
}
