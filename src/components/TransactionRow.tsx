import type { Account, Category, Transaction } from '../db/types'
import { formatSigned } from '../lib/money'

interface Props {
  tx: Transaction
  category?: Category
  account?: Account
  onClick: () => void
}

export function TransactionRow({ tx, category, account, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-slate-50"
    >
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg"
        style={{ backgroundColor: `${category?.color ?? '#64748b'}22` }}
      >
        {category?.icon ?? '❔'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {tx.memo || category?.name || '분류 없음'}
        </span>
        <span className="block truncate text-xs text-slate-500">
          {[tx.memo ? category?.name : null, account?.name].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span
        className={`shrink-0 font-semibold tabular-nums ${
          tx.type === 'income' ? 'text-blue-600' : 'text-slate-900'
        }`}
      >
        {formatSigned(tx.amount, tx.type)}
      </span>
    </button>
  )
}
