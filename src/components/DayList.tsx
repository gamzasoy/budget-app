import { useAccountMap, useCategoryMap } from '../db/hooks'
import type { Transaction } from '../db/types'
import { formatDay } from '../lib/date'
import { formatNumber } from '../lib/money'
import { groupByDate, type DayGroup } from '../lib/summary'
import { TransactionRow } from './TransactionRow'

interface Props {
  transactions: Transaction[]
  onSelect: (tx: Transaction) => void
  limit?: number
}

/** 날짜별로 묶은 거래 목록 */
export function DayList({ transactions, onSelect, limit }: Props) {
  const catMap = useCategoryMap()
  const accMap = useAccountMap()
  const groups = limit === undefined ? groupByDate(transactions) : takeFirst(groupByDate(transactions), limit)

  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <section key={g.date} className="overflow-hidden rounded-2xl bg-white">
          <header className="flex items-center justify-between border-b border-slate-100 px-4 py-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">{formatDay(g.date)}</span>
            <span className="space-x-2 tabular-nums">
              {g.income > 0 && <span className="text-blue-600">+{formatNumber(g.income)}</span>}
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
