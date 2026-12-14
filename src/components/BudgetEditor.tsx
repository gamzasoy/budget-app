import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { saveBudgets } from '../db/budgets'
import { db } from '../db/db'
import { useMonthTransactions } from '../db/hooks'
import type { Category } from '../db/types'
import { effectiveBudgets, TOTAL_BUDGET } from '../lib/budget'
import { addMonths, formatMonth } from '../lib/date'
import { formatNumber, formatWon, parseAmount } from '../lib/money'
import { byCategory, summarize } from '../lib/summary'

interface Props {
  month: string
  onClose: () => void
}

/** 예산 정하기 창. 데이터를 다 불러온 뒤에 폼을 그린다. */
export function BudgetEditor({ month, onClose }: Props) {
  const data = useLiveQuery(async () => {
    const [rows, categories] = await Promise.all([db.budgets.toArray(), db.categories.orderBy('order').toArray()])
    return { budgets: effectiveBudgets(rows, month), categories }
  }, [month])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink/30 backdrop-blur-[2px] wide:items-center wide:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="예산 정하기"
        className="animate-pop flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-[32px] bg-cream wide:max-h-[90dvh] wide:max-w-2xl wide:rounded-[32px]"
        onClick={(e) => e.stopPropagation()}
      >
        {data ? (
          <Form month={month} initial={data.budgets} categories={data.categories} onClose={onClose} />
        ) : (
          <p className="p-10 text-center font-cute text-ink-soft">🐷 불러오는 중…</p>
        )}
      </div>
    </div>
  )
}

interface FormProps {
  month: string
  initial: Map<number, number>
  categories: Category[]
  onClose: () => void
}

function Form({ month, initial, categories, onClose }: FormProps) {
  const [values, setValues] = useState(() => new Map(initial))
  const [saving, setSaving] = useState(false)
  const lastMonthTxs = useMonthTransactions(addMonths(month, -1))
  const lastByCat = new Map(byCategory(lastMonthTxs, 'expense').map((c) => [c.categoryId, c.total]))
  const lastTotal = summarize(lastMonthTxs).expense

  // 지출 카테고리 중 숨기지 않았거나, 숨겼어도 예산이 있는 것
  const cats = categories.filter((c) => c.type === 'expense' && (!c.hidden || initial.has(c.id)))
  const get = (cid: number) => values.get(cid) ?? 0
  const set = (cid: number, v: number) => setValues((m) => new Map(m).set(cid, v))

  const total = get(TOTAL_BUDGET)
  const catSum = cats.reduce((s, c) => s + get(c.id), 0)

  async function save() {
    setSaving(true)
    const all = new Map<number, number>([[TOTAL_BUDGET, total]])
    for (const c of cats) all.set(c.id, get(c.id))
    await saveBudgets(month, all)
    onClose()
  }

  return (
    <>
      <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-rose-200 wide:hidden" />
      <div className="flex items-start justify-between gap-3 px-5 pt-3">
        <div>
          <h3 className="font-cute text-xl">🎯 {formatMonth(month)} 예산</h3>
          <p className="mt-0.5 text-xs text-ink-soft">정한 예산은 이 달부터 다음 달에도 계속 이어져요.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-ink-soft shadow-soft"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-3 wide:grid wide:grid-cols-2 wide:items-start wide:gap-4 wide:space-y-0">
        <div className="space-y-2">
          <label className="block rounded-3xl bg-white px-4 py-3 shadow-soft focus-within:ring-2 focus-within:ring-rose-200">
            <span className="font-cute text-sm text-ink-soft">한 달 전체 예산</span>
            <div className="flex items-baseline gap-1">
              <input
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={total ? formatNumber(total) : ''}
                onChange={(e) => set(TOTAL_BUDGET, parseAmount(e.target.value))}
                className="w-full min-w-0 bg-transparent text-right font-cute text-3xl tabular-nums outline-none placeholder:text-rose-200"
              />
              <span className="font-cute text-lg text-ink-soft">원</span>
            </div>
            <span className="mt-1 block text-right text-xs text-ink-soft">
              지난달 쓴 돈 {formatWon(lastTotal)}
            </span>
          </label>
          <div className="flex flex-wrap gap-1.5 px-1">
            {[300000, 500000, 1000000, 1500000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => set(TOTAL_BUDGET, v)}
                className="press rounded-full bg-white px-3 py-1 font-cute text-xs text-ink-soft shadow-soft"
              >
                {v / 10000}만원
              </button>
            ))}
            {total > 0 && (
              <button
                type="button"
                onClick={() => set(TOTAL_BUDGET, 0)}
                className="press rounded-full bg-rose-50 px-3 py-1 font-cute text-xs text-rose-500"
              >
                예산 없애기
              </button>
            )}
          </div>
          {total > 0 && catSum > total && (
            <p className="px-1 font-cute text-xs text-amber-600">
              🐽 카테고리 예산 합계({formatWon(catSum)})가 전체 예산보다 많아요.
            </p>
          )}
        </div>

        <div>
          <p className="mb-2 px-1 font-cute text-sm text-ink-soft">
            카테고리별 예산 <span className="text-xs">(필요한 것만 · 비우면 없음)</span>
          </p>
          <ul className="space-y-1.5 rounded-3xl bg-white p-2 shadow-soft">
            {cats.map((c) => (
              <li key={c.id}>
                <label className="flex items-center gap-2.5 rounded-2xl px-2 py-1.5 focus-within:bg-rose-50">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
                    style={{ backgroundColor: `${c.color}26` }}
                  >
                    {c.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{c.name}</span>
                    <span className="block text-[11px] text-ink-soft">
                      지난달 {formatNumber(lastByCat.get(c.id) ?? 0)}원
                    </span>
                  </span>
                  <input
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label={`${c.name} 예산`}
                    placeholder="없음"
                    value={get(c.id) ? formatNumber(get(c.id)) : ''}
                    onChange={(e) => set(c.id, parseAmount(e.target.value))}
                    className="w-28 rounded-xl bg-cream px-2.5 py-1.5 text-right font-cute tabular-nums outline-none placeholder:text-ink-soft/40"
                  />
                  <span className="font-cute text-sm text-ink-soft">원</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex gap-2 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onClose}
          className="press rounded-2xl bg-white px-5 py-3.5 font-cute text-ink-soft shadow-soft"
        >
          취소
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="press flex-1 rounded-2xl bg-rose-400 py-3.5 font-cute text-lg text-white shadow-cute active:bg-rose-500 disabled:opacity-60"
        >
          예산 정했어요!
        </button>
      </div>
    </>
  )
}
