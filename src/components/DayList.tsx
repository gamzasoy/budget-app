import { useAccountMap, useCategoryMap } from '../db/hooks'
import type { Transaction } from '../db/types'
import { formatDay, formatDayFull } from '../lib/date'
import { formatNumber } from '../lib/money'
import { groupByDate, type DayGroup } from '../lib/summary'
import { TransactionRow } from './TransactionRow'

interface Props {
  transactions: Transaction[]
  onSelect: (tx: Transaction) => void
  limit?: number
  /** 넓은 화면(폴드 펼침)에서 두 단으로 */
  columns?: boolean
  /** 여러 달에 걸친 목록이면 월까지 표시 */
  fullDate?: boolean
}

/** 날짜별로 묶은 거래 목록 */
export function DayList({ transactions, onSelect, limit, columns, fullDate }: Props) {
  const catMap = useCategoryMap()
  const accMap = useAccountMap()
  const groups = limit === undefined ? groupByDate(transactions) : takeFirst(groupByDate(transactions), limit)

  return (
    <div className={columns ? 'wide:columns-2 wide:gap-4' : ''}>
      {groups.map((g) => (
        <section key={g.date} className="mb-3 break-inside-avoid rounded-3xl bg-card p-1.5 shadow-soft">
          <header className="flex items-center justify-between px-3 pt-1.5 pb-1 text-xs text-ink-soft">
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-cute text-[13px] text-amber-700">
              {fullDate ? formatDayFull(g.date) : formatDay(g.date)}
            </span>
            <span className="space-x-2 tabular-nums">
              {g.income > 0 && <span className="text-sky-500">+{formatNumber(g.income)}</span>}
              {g.saving > 0 && <span className="text-emerald-600">🐷{formatNumber(g.saving)}</span>}
              {g.expense > 0 && <span>-{formatNumber(g.expense)}</span>}
            </span>
          </header>
          {g.items.map((tx) => (
            <TransactionRow
              key={tx.id}
              tx={tx}
              category={catMap.get(tx.categoryId)}
              account={accMap.get(tx.accountId)}
              onClick={() => onSelect(tx)}
            />
          ))}
        </section>
      ))}
    </div>
  )
}

/** 앞에서부터 거래 limit건만 남긴다. */
function takeFirst(groups: DayGroup[], limit: number): DayGroup[] {
  const out: DayGroup[] = []
  let left = limit
  for (const g of groups) {
    if (left <= 0) break
    const items = g.items.slice(0, left)
    left -= items.length
    out.push({ ...g, items })
  }
  return out
}
