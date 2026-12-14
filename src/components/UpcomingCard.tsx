import { useCategoryMap } from '../db/hooks'
import { useRecurrings } from '../db/recurring'
import { formatDay, today } from '../lib/date'
import { formatNumber, formatWon } from '../lib/money'
import { upcomingThisMonth } from '../lib/recurring'

const SHOW = 4

/** 홈: 이번 달에 아직 남은 고정지출 */
export function UpcomingCard({ onManage }: { onManage: () => void }) {
  const rules = useRecurrings()
  const catMap = useCategoryMap()
  const todayKey = today()
  const upcoming = upcomingThisMonth(rules ?? [], todayKey).filter((u) => u.rule.type === 'expense')
  if (upcoming.length === 0) return null

  const total = upcoming.reduce((s, u) => s + u.rule.amount, 0)
  return (
    <section className="rounded-[28px] bg-white p-4 shadow-soft">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-cute text-lg">🔁 이번 달 남은 고정지출</h2>
        <button type="button" onClick={onManage} className="press shrink-0 font-cute text-sm text-rose-400">
          관리 ›
        </button>
      </div>
      <p className="mt-0.5 text-xs text-ink-soft">
        {upcoming.length}건 · <span className="font-cute text-ink">{formatWon(total)}</span> 더 나갈 예정이에요
      </p>
      <ul className="mt-2 space-y-1.5">
        {upcoming.slice(0, SHOW).map(({ rule: r, date }) => {
          const c = catMap.get(r.categoryId)
          return (
            <li key={r.id} className="flex items-center gap-2.5 text-sm">
              <span className="w-16 shrink-0 rounded-full bg-amber-50 py-0.5 text-center font-cute text-xs text-amber-700">
                {date === todayKey ? '오늘' : formatDay(date)}
              </span>
              <span className="text-base">{c?.icon}</span>
              <span className="min-w-0 flex-1 truncate">{r.memo || c?.name}</span>
              <span className="shrink-0 font-cute tabular-nums">{formatNumber(r.amount)}</span>
            </li>
          )
        })}
      </ul>
      {upcoming.length > SHOW && (
        <p className="mt-1.5 text-center text-xs text-ink-soft">외 {upcoming.length - SHOW}건</p>
      )}
    </section>
  )
}
