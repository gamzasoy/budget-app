import { useLiveQuery } from 'dexie-react-hooks'
import { exportBackup, LAST_BACKUP_KEY } from '../db/backupIo'
import { db, getMeta } from '../db/db'
import { useMonthTransactions } from '../db/hooks'
import type { Transaction } from '../db/types'
import { DayList } from '../components/DayList'
import { MonthNav } from '../components/MonthNav'
import { daysBetween } from '../lib/date'
import { formatWon } from '../lib/money'
import { summarize } from '../lib/summary'

const BACKUP_REMIND_DAYS = 14

interface Props {
  month: string
  onMonthChange: (m: string) => void
  onSelect: (tx: Transaction) => void
  onSeeAll: () => void
}

export function HomePage({ month, onMonthChange, onSelect, onSeeAll }: Props) {
  const txs = useMonthTransactions(month)
  const { income, expense, balance } = summarize(txs)

  // 백업 알림: 거래가 있는데 마지막 백업이 없거나 오래됐을 때
  const backupDays = useLiveQuery(async () => {
    const total = await db.transactions.count()
    if (total === 0) return null
    const last = await getMeta<number>(LAST_BACKUP_KEY)
    return last ? daysBetween(last, Date.now()) : Infinity
  })

  return (
    <div className="space-y-4">
      <MonthNav month={month} onChange={onMonthChange} />

      <section className="rounded-3xl bg-slate-900 p-5 text-white">
        <p className="text-sm text-slate-300">이번 달 지출</p>
        <p className="mt-1 text-3xl font-bold tabular-nums">{formatWon(expense)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-slate-300">수입</p>
            <p className="mt-0.5 font-semibold tabular-nums text-sky-300">{formatWon(income)}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-slate-300">남은 돈</p>
            <p className={`mt-0.5 font-semibold tabular-nums ${balance < 0 ? 'text-red-300' : ''}`}>
              {balance < 0 ? '-' : ''}
              {formatWon(Math.abs(balance))}
            </p>
          </div>
        </div>
      </section>

      {backupDays != null && backupDays >= BACKUP_REMIND_DAYS && (
        <section className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          <span className="text-xl">💾</span>
          <p className="flex-1">
            {backupDays === Infinity ? '아직 백업한 적이 없어요.' : `마지막 백업 후 ${backupDays}일 지났어요.`}
            <br />
            <span className="text-amber-700">데이터는 이 기기에만 저장돼요.</span>
          </p>
          <button
            type="button"
            onClick={() => exportBackup().catch((e) => alert(`백업 실패: ${(e as Error).message}`))}
            className="shrink-0 rounded-lg bg-amber-500 px-3 py-2 font-semibold text-white"
          >
            백업
          </button>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-bold">최근 내역</h2>
          {txs.length > 0 && (
            <button type="button" onClick={onSeeAll} className="text-sm text-slate-500">
              전체 보기 ›
            </button>
          )}
        </div>
        {txs.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
            이 달에는 아직 내역이 없어요.
            <br />
            아래 <b className="text-blue-600">+</b> 버튼으로 첫 거래를 적어 보세요.
          </div>
        ) : (
          <DayList transactions={txs} onSelect={onSelect} limit={10} />
        )}
      </section>
    </div>
  )
}
