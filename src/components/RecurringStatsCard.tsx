import { useAccountMap, useCategoryMap } from '../db/hooks'
import { useRecurrings } from '../db/recurring'
import type { Transaction, TxType } from '../db/types'
import { formatDay, today } from '../lib/date'
import { formatWon } from '../lib/money'
import { describeDay, recurringReport } from '../lib/recurring'
import { txType } from '../lib/txType'

const TITLE: Record<TxType, string> = { expense: '고정지출', income: '고정 수입', saving: '자동 저축' }

interface Props {
  month: string
  type: TxType
  transactions: Transaction[]
  /** 이 달 그 종류 전체 합계 (비율 계산용) */
  total: number
}

/** 통계 화면: 그 달의 고정 거래를 모아 보여준다 */
export function RecurringStatsCard({ month, type, transactions, total }: Props) {
  const rules = useRecurrings()
  const catMap = useCategoryMap()
  const accMap = useAccountMap()
  if (!rules) return null

  const report = recurringReport(transactions, rules, month, type, today())
  const title = TITLE[type]

  if (report.items.length === 0) {
    // 고정지출을 하나도 안 쓰는 사람에게만 안내
    if (type !== 'expense' || rules.length > 0) return null
    return (
      <section className="rounded-[28px] bg-card px-4 py-3.5 shadow-soft">
        <h3 className="font-cute text-ink-soft">🔁 {title}</h3>
        <p className="mt-1 text-sm text-ink-soft">
          설정 → 고정지출에서 월세, 통신비, 구독료를 등록하면 여기에 모아서 보여줘요 🐷
        </p>
      </section>
    )
  }

  const ratio = total > 0 ? Math.round((report.done / total) * 100) : 0

  return (
    <section className="rounded-[28px] bg-card p-2 shadow-soft">
      <header className="px-2.5 pt-1.5 pb-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-cute text-lg">🔁 {title}</h3>
          <span className={`font-cute text-lg tabular-nums ${txType(type).text}`}>{formatWon(report.done)}</span>
        </div>
        <p className="space-x-2 text-xs text-ink-soft">
          {report.done > 0 && (
            <span>
              이 달 {txType(type).label}의 <span className="font-cute text-ink">{ratio}%</span>
            </span>
          )}
          {report.upcoming > 0 && <span>· 남은 예정 {formatWon(report.upcoming)}</span>}
        </p>
      </header>
      <ul>
        {report.items.map((it) => {
          const c = catMap.get(it.categoryId)
          const acc = accMap.get(it.accountId)
          return (
            <li
              key={`${it.recurringId}-${it.upcoming}`}
              className={`flex items-center gap-3 rounded-2xl px-2.5 py-2 ${it.upcoming ? 'opacity-60' : ''}`}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg"
                style={{ backgroundColor: `${c?.color ?? '#94a3b8'}26` }}
              >
                {c?.icon ?? '❔'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {it.memo || c?.name || '이름 없음'}
                  {it.dates.length > 1 && <span className="ml-1.5 text-xs text-ink-soft">{it.dates.length}번</span>}
                </span>
                <span className="block truncate text-xs text-ink-soft">
                  {[
                    it.upcoming ? `${formatDay(it.dates[0])} 예정` : it.dates.map(formatDay).join(', '),
                    it.rule ? (it.rule.paused ? '⏸ 멈춤' : describeDay(it.rule.day)) : '규칙 삭제됨',
                    acc?.name,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <span className="shrink-0 font-cute tabular-nums">{formatWon(it.amount)}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
