import type { Account, Category, Transaction } from '../db/types'
import { txType } from '../lib/txType'
import { formatSigned } from '../lib/money'

interface Props {
  tx: Transaction
  category?: Category
  account?: Account
  onClick: () => void
  /** 날짜별로 묶지 않은 목록에서 보여줄 날짜 */
  dateLabel?: string
}

export function TransactionRow({ tx, category, account, onClick, dateLabel }: Props) {
  const color = category?.color ?? '#94a3b8'
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors active:bg-rose-50"
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl"
        style={{ backgroundColor: `${color}26` }}
      >
        {category?.icon ?? '❔'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {tx.recurringId !== undefined && (
            <span className="mr-1 text-xs" title="고정지출" aria-label="고정지출">
              🔁
            </span>
          )}
          {tx.refund && (
            <span className="mr-1 rounded-full bg-emerald-50 px-1.5 py-0.5 align-middle font-cute text-[11px] text-emerald-600">
              환급
            </span>
          )}
          {tx.memo || category?.name || '분류 없음'}
        </span>
        <span className="block truncate text-xs text-ink-soft">
          {[dateLabel, tx.memo ? category?.name : null, account?.name].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className={`shrink-0 font-cute text-lg tabular-nums ${tx.refund ? 'text-emerald-600' : txType(tx.type).text}`}>
        {formatSigned(tx.amount, tx.type, tx.refund)}
      </span>
    </button>
  )
}
