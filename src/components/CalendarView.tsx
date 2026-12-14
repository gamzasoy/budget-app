import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db/db'
import { useAccountMap, useCategoryMap } from '../db/hooks'
import type { Transaction } from '../db/types'
import { calendarWeeks, dailyTotals, formatCompact, noSpendDays } from '../lib/calendar'
import { formatDay, today } from '../lib/date'
import { formatNumber, formatWon } from '../lib/money'
import { TransactionRow } from './TransactionRow'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** 그 달에서 가장 많이 쓴 날 대비 비율로 칸 색을 정한다 */
function heatClass(expense: number, max: number): string {
  if (!expense || !max) return 'bg-card'
  const r = expense / max
  if (r > 0.75) return 'bg-rose-300'
  if (r > 0.5) return 'bg-rose-200'
  if (r > 0.25) return 'bg-rose-100'
  return 'bg-rose-50'
}

interface Props {
  month: string
  transactions: Transaction[]
  onSelect: (tx: Transaction) => void
  onAdd: (date: string) => void
}

export function CalendarView({ month, transactions, onSelect, onAdd }: Props) {
  const todayKey = today()
  const catMap = useCategoryMap()
  const accMap = useAccountMap()
  const firstDate = useLiveQuery(async () => (await db.transactions.orderBy('date').first())?.date)

  // 선택한 날. 다른 달로 넘어가면 그 달에 맞게 다시 고른다.
  const [picked, setPicked] = useState<string | null>(null)
  const selected =
    picked?.startsWith(month) ? picked : todayKey.startsWith(month) ? todayKey : null

  const totals = dailyTotals(transactions)
  const maxExpense = Math.max(0, ...[...totals.values()].map((t) => t.expense))
  const noSpend = noSpendDays(month, totals, firstDate, todayKey)
  const biggest = [...totals.entries()].reduce<[string, number] | null>(
    (best, [d, t]) => (t.expense > (best?.[1] ?? 0) ? [d, t.expense] : best),
    null,
  )

  const dayTxs = selected
    ? transactions.filter((t) => t.date === selected).sort((a, b) => b.createdAt - a.createdAt)
    : []
  const dayTotal = selected ? totals.get(selected) : undefined

  return (
    <div className="space-y-4 wide:grid wide:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] wide:items-start wide:gap-6 wide:space-y-0">
      <section className="rounded-[28px] bg-card p-2.5 shadow-soft short:p-2">
        <div className="mb-2 flex flex-wrap items-center gap-1.5 px-1 pt-1">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-cute text-xs text-emerald-600">
            🐷 무지출 {noSpend.size}일
          </span>
          {biggest && (
            <span className="rounded-full bg-rose-50 px-2.5 py-1 font-cute text-xs text-rose-500">
              💸 제일 많이 쓴 날 {Number(biggest[0].slice(8))}일 · {formatCompact(biggest[1])}
            </span>
          )}
        </div>

        <div className="grid grid-cols-7 text-center font-cute text-xs">
          {WEEKDAYS.map((w, i) => (
            <div
              key={w}
              className={`pb-1 ${i === 0 ? 'text-rose-400' : i === 6 ? 'text-sky-500' : 'text-ink-soft'}`}
            >
              {w}
            </div>
          ))}
        </div>

        <div className="space-y-1">
          {calendarWeeks(month).map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-1">
              {week.map((d, i) => {
                if (!d) return <div key={i} />
                const t = totals.get(d)
                const isToday = d === todayKey
                const isSel = d === selected
                const isFuture = d > todayKey
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPicked(d)}
                    aria-label={`${formatDay(d)}${t && t.expense > 0 ? ` 지출 ${formatWon(t.expense)}` : ''}${
                      t?.refund ? ` 환급 ${formatWon(t.refund)}` : ''
                    }${
                      t?.income ? ` 수입 ${formatWon(t.income)}` : ''
                    }${t?.saving ? ` 저축 ${formatWon(t.saving)}` : ''}`}
                    aria-pressed={isSel}
                    className={`press relative flex h-14 flex-col items-center rounded-2xl pt-1 short:h-12 wide:h-16 ${heatClass(
                      Math.max(0, t?.expense ?? 0),
                      maxExpense,
                    )} ${isSel ? 'ring-2 ring-rose-400' : ''} ${isFuture ? 'opacity-50' : ''}`}
                  >
                    <span
                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-cute text-xs ${
                        isToday
                          ? 'bg-ink text-cream'
                          : i === 0
                            ? 'text-rose-400'
                            : i === 6
                              ? 'text-sky-500'
                              : 'text-ink'
                      }`}
                    >
                      {Number(d.slice(8))}
                    </span>
                    <span className="mt-auto mb-1 flex flex-col items-center leading-none">
                      {t?.income ? (
                        <span className="font-cute text-[10px] tabular-nums text-sky-500">+{formatCompact(t.income)}</span>
                      ) : null}
                      {t && t.expense > 0 ? (
                        <span className="font-cute text-[10px] tabular-nums text-ink">-{formatCompact(t.expense)}</span>
                      ) : t && t.expense < 0 ? (
                        // 환급이 쓴 돈보다 많은 날
                        <span className="font-cute text-[10px] tabular-nums text-emerald-600">+{formatCompact(-t.expense)}</span>
                      ) : noSpend.has(d) ? (
                        <span className="text-xs" title="무지출">
                          🐷
                        </span>
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[28px] bg-card p-2 shadow-soft wide:sticky wide:top-6">
        {selected ? (
          <>
            <header className="flex items-center justify-between gap-2 px-2.5 pt-1.5 pb-1">
              <div>
                <h3 className="font-cute text-lg">{formatDay(selected)}</h3>
                <p className="space-x-2 text-xs tabular-nums text-ink-soft">
                  {dayTotal?.income ? <span className="text-sky-500">+{formatNumber(dayTotal.income)}</span> : null}
                  {dayTotal && dayTotal.expense + dayTotal.refund > 0 ? (
                    <span>-{formatNumber(dayTotal.expense + dayTotal.refund)}</span>
                  ) : null}
                  {dayTotal?.refund ? <span className="text-emerald-600">환급 +{formatNumber(dayTotal.refund)}</span> : null}
                  {dayTotal?.saving ? <span className="text-emerald-600">🐷{formatNumber(dayTotal.saving)}</span> : null}
                  {!dayTotal && <span>기록 없음</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAdd(selected)}
                className="press rounded-full bg-rose-400 px-3.5 py-1.5 font-cute text-sm text-white shadow-cute"
              >
                + 이 날 적기
              </button>
            </header>
            {dayTxs.length === 0 ? (
              <p className="py-6 text-center font-cute text-sm text-ink-soft">
                {noSpend.has(selected) ? '🐷 무지출 데이! 잘했어요 🎉' : '이 날은 기록이 없어요'}
              </p>
            ) : (
              dayTxs.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  category={catMap.get(tx.categoryId)}
                  account={accMap.get(tx.accountId)}
                  onClick={() => onSelect(tx)}
                />
              ))
            )}
          </>
        ) : (
          <p className="py-6 text-center font-cute text-sm text-ink-soft">📅 날짜를 누르면 그 날 내역이 보여요</p>
        )}
      </section>
    </div>
  )
}
