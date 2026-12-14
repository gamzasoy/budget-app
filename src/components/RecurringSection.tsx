import { useState } from 'react'
import { txType } from '../lib/txType'
import { useAccountMap, useCategoryMap } from '../db/hooks'
import { useRecurrings } from '../db/recurring'
import type { Recurring } from '../db/types'
import { formatDayFull, today } from '../lib/date'
import { formatWon } from '../lib/money'
import { describeDay, nextDate } from '../lib/recurring'
import { RecurringEditor } from './RecurringEditor'

interface Props {
  onToast: (message: string) => void
}

/** 설정 화면의 고정지출 목록 */
export function RecurringSection({ onToast }: Props) {
  const rules = useRecurrings()
  const catMap = useCategoryMap()
  const accMap = useAccountMap()
  const todayKey = today()
  const [editing, setEditing] = useState<Recurring | 'new' | null>(null)

  const active = (rules ?? []).filter((r) => !r.paused)
  const monthlyExpense = active.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0)
  const monthlyIncome = active.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0)
  const monthlySaving = active.filter((r) => r.type === 'saving').reduce((s, r) => s + r.amount, 0)
  const sorted = [...(rules ?? [])].sort((a, b) => Number(a.paused) - Number(b.paused) || a.day - b.day)

  return (
    <section>
      <h2 className="mb-2 px-1 font-cute text-ink-soft">🔁 고정지출</h2>
      <div className="overflow-hidden rounded-[28px] bg-card shadow-soft">
        {sorted.length > 0 && (
          <p className="space-x-2 px-4 pt-3 text-sm text-ink-soft">
            <span>
              매달 <span className="font-cute text-ink">{formatWon(monthlyExpense)}</span> 나가요
            </span>
            {monthlySaving > 0 && <span className="text-emerald-600">· 저축 {formatWon(monthlySaving)}</span>}
            {monthlyIncome > 0 && <span className="text-sky-600">· 들어오는 돈 {formatWon(monthlyIncome)}</span>}
          </p>
        )}
        <ul className="p-1.5">
          {sorted.map((r) => {
            const c = catMap.get(r.categoryId)
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setEditing(r)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left active:bg-rose-50 ${
                    r.paused ? 'opacity-50' : ''
                  }`}
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg"
                    style={{ backgroundColor: `${c?.color ?? '#94a3b8'}26` }}
                  >
                    {c?.icon ?? '❔'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.memo || c?.name || '이름 없음'}</span>
                    <span className="block truncate text-xs text-ink-soft">
                      {r.paused
                        ? '⏸ 멈춤'
                        : `${describeDay(r.day)} · 다음 ${formatDayFull(nextDate(r, todayKey), todayKey)}`}
                      {accMap.get(r.accountId) && ` · ${accMap.get(r.accountId)!.name}`}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 font-cute tabular-nums ${txType(r.type).text}`}
                  >
                    {formatWon(r.amount)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {sorted.length === 0 && (
          <p className="px-4 pb-2 text-center text-sm text-ink-soft">
            월세, 통신비, 구독료, 적금처럼 매달 나가는 돈을 등록하면 그 날 자동으로 적어 줘요 🐷
          </p>
        )}
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="w-full border-t border-rose-50 py-3 font-cute text-rose-400"
        >
          + 고정지출 추가
        </button>
      </div>
      {editing && (
        <RecurringEditor
          editing={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onToast={onToast}
        />
      )}
    </section>
  )
}
