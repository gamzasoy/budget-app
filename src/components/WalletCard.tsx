import { useState } from 'react'
import { useAccountSummaries } from '../db/accounts'
import { accountIcon, isTracked } from '../lib/accounts'
import { formatMonth } from '../lib/date'
import { formatNumber } from '../lib/money'
import { AccountSheet } from './AccountSheet'
import { TransferSheet } from './TransferSheet'

interface Props {
  month: string
  onToast: (message: string) => void
}

/** 홈: 결제수단별 잔액과 이 달 사용액 */
export function WalletCard({ month, onToast }: Props) {
  const summaries = useAccountSummaries(month)
  const [openId, setOpenId] = useState<number | null>(null)
  const [transferFrom, setTransferFrom] = useState<number | 'any' | null>(null)
  if (!summaries || summaries.length === 0) return null

  const anyTracked = summaries.some((s) => isTracked(s.account))
  const open = summaries.find((s) => s.account.id === openId)
  const monthLabel = formatMonth(month).replace(/^\d+년 /, '')

  return (
    <section className="rounded-[28px] bg-white p-4 shadow-soft">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-cute text-lg">👛 내 지갑</h2>
        {anyTracked && (
          <button
            type="button"
            onClick={() => setTransferFrom('any')}
            className="press shrink-0 font-cute text-sm text-sky-500"
          >
            🔄 옮기기
          </button>
        )}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 short:gap-1.5">
        {summaries.map(({ account: a, balance, expense, income }) => {
          const tracked = balance !== null
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setOpenId(a.id)}
              aria-label={`${a.name} 자세히`}
              className={`press min-w-0 rounded-2xl p-2.5 text-left ${tracked ? 'bg-emerald-50' : 'bg-cream'}`}
            >
              <p className="flex items-center gap-1 truncate font-cute text-[13px] text-ink-soft">
                <span>{accountIcon(a.name)}</span>
                <span className="truncate">{a.name}</span>
              </p>
              {tracked ? (
                <>
                  <p
                    className={`mt-0.5 truncate font-cute text-[15px] tabular-nums ${balance < 0 ? 'text-rose-500' : 'text-emerald-700'}`}
                  >
                    {formatNumber(balance)}
                  </p>
                  <p className="truncate text-[10px] text-ink-soft">잔액</p>
                </>
              ) : (
                <>
                  <p className="mt-0.5 truncate font-cute text-[15px] tabular-nums">
                    {expense > 0 ? `-${formatNumber(expense)}` : income > 0 ? `+${formatNumber(income)}` : '0'}
                  </p>
                  <p className="truncate text-[10px] text-ink-soft">
                    {monthLabel} {expense > 0 || income === 0 ? '쓴 돈' : '들어온 돈'}
                  </p>
                </>
              )}
            </button>
          )
        })}
      </div>
      {!anyTracked && (
        <p className="mt-2 text-center text-[11px] text-ink-soft">
          💡 통장이나 현금을 눌러 잔액을 넣으면 남은 돈을 보여줘요
        </p>
      )}

      {open && (
        <AccountSheet
          key={open.account.id}
          summary={open}
          month={month}
          onClose={() => setOpenId(null)}
          onTransfer={() => {
            setOpenId(null)
            setTransferFrom(open.account.id)
          }}
          onToast={onToast}
        />
      )}
      {transferFrom !== null && (
        <TransferSheet
          summaries={summaries}
          initialFrom={transferFrom === 'any' ? undefined : transferFrom}
          onClose={() => setTransferFrom(null)}
          onToast={onToast}
        />
      )}
    </section>
  )
}
