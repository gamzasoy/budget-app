import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { BudgetCard } from '../components/BudgetCard'
import { BudgetEditor } from '../components/BudgetEditor'
import { UpcomingCard } from '../components/UpcomingCard'
import { QuickBar } from '../components/QuickBar'
import { WalletCard } from '../components/WalletCard'
import type { ToastData } from '../components/Toast'
import type { Preset } from '../lib/templates'
import { exportBackup, LAST_BACKUP_KEY } from '../db/backupIo'
import { db, getMeta } from '../db/db'
import { useMonthTransactions } from '../db/hooks'
import type { Transaction } from '../db/types'
import { DayList } from '../components/DayList'
import { MonthNav } from '../components/MonthNav'
import { useMonthBudgets } from '../db/budgets'
import { budgetStatus, TOTAL_BUDGET } from '../lib/budget'
import { currentMonth, daysBetween, today } from '../lib/date'
import { formatWon } from '../lib/money'
import { summarize, type Totals } from '../lib/summary'

const BACKUP_REMIND_DAYS = 14

interface Props {
  month: string
  onMonthChange: (m: string) => void
  onSelect: (tx: Transaction) => void
  onSeeAll: () => void
  onManageRecurring: () => void
  onOpenPreset: (preset: Preset & { templateId?: number }) => void
  onToast: (t: ToastData) => void
}

/** 예산이 있으면 예산 기준, 없으면 수입 대비 지출에 따라 돼지가 한마디 */
function piggySays({ income, expense }: Totals, month: string, budget?: number): { face: string; text: string } {
  if (budget) {
    const s = budgetStatus(expense, budget, month, today())
    if (s.level === 'over') return { face: '🐖', text: '예산을 넘었어요… 🥲' }
    if (s.level === 'warn') return { face: '🐽', text: '예산이 얼마 안 남았어요!' }
    if (s.timeRatio > 0 && s.ratio > s.timeRatio + 0.1) return { face: '🐽', text: '조금 빠르게 쓰고 있어요 🐾' }
    return { face: '🐷', text: '예산 안에서 잘하고 있어요! ✨' }
  }
  if (expense === 0 && income === 0) return { face: '🐷', text: '이번 달도 알뜰하게 시작해요!' }
  if (income === 0) return { face: '🐷', text: '오늘도 차곡차곡 적어볼까요?' }
  const r = expense / income
  if (r < 0.5) return { face: '🐷', text: '아주 잘하고 있어요! ✨' }
  if (r < 0.8) return { face: '🐽', text: '조금만 더 아껴볼까요? 🍀' }
  if (r <= 1) return { face: '🐖', text: '이번 달은 거의 다 썼어요 😮' }
  return { face: '🐖', text: '지갑이 울고 있어요… 🥲' }
}

export function HomePage({
  month,
  onMonthChange,
  onSelect,
  onSeeAll,
  onManageRecurring,
  onOpenPreset,
  onToast,
}: Props) {
  const txs = useMonthTransactions(month)
  const totals = summarize(txs)
  const { income, expense, saving, balance } = totals
  const piggy = piggySays(totals, month, useMonthBudgets(month).get(TOTAL_BUDGET))
  const [editingBudget, setEditingBudget] = useState(false)

  // 백업 알림: 거래가 있는데 마지막 백업이 없거나 오래됐을 때
  const backupDays = useLiveQuery(async () => {
    const total = await db.transactions.count()
    if (total === 0) return null
    const last = await getMeta<number>(LAST_BACKUP_KEY)
    return last ? daysBetween(last, Date.now()) : Infinity
  })

  return (
    <div className="space-y-4 wide:grid wide:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] wide:items-start wide:gap-6 wide:space-y-0">
      <div className="space-y-4 wide:sticky wide:top-6">
        <MonthNav month={month} onChange={onMonthChange} />

        <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-rose-200 via-pink-100 to-amber-100 p-5 shadow-cute short:p-4">
          <span aria-hidden className="absolute -right-3 -top-4 text-[88px] opacity-90 short:text-[72px]">
            {piggy.face}
          </span>
          <p className="font-cute text-sm text-rose-700/80">이번 달 쓴 돈</p>
          <p className="mt-1 font-cute text-4xl tabular-nums short:text-[34px]">{formatWon(expense)}</p>
          <p className="mt-1.5 inline-block rounded-full bg-card/70 px-3 py-1 font-cute text-[13px] text-rose-600">
            {piggy.text}
          </p>
          {saving > 0 && (
            <p className="mt-1.5 ml-1 inline-block rounded-full bg-emerald-50 px-3 py-1 font-cute text-[13px] text-emerald-700">
              🐷 저축 {formatWon(saving)}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2.5 short:mt-3">
            <div className="rounded-2xl bg-card/75 p-3">
              <p className="text-xs text-ink-soft">💰 들어온 돈</p>
              <p className="mt-0.5 font-cute text-lg tabular-nums text-sky-500">{formatWon(income)}</p>
            </div>
            <div className="rounded-2xl bg-card/75 p-3">
              <p className="text-xs text-ink-soft">👛 남은 돈</p>
              <p className={`mt-0.5 font-cute text-lg tabular-nums ${balance < 0 ? 'text-rose-500' : ''}`}>
                {balance < 0 ? '-' : ''}
                {formatWon(Math.abs(balance))}
              </p>
            </div>
          </div>
        </section>

        <QuickBar onOpen={onOpenPreset} onToast={onToast} onManage={onManageRecurring} />

        <BudgetCard month={month} transactions={txs} onEdit={() => setEditingBudget(true)} />

        <WalletCard month={month} onToast={(message) => onToast({ message })} />

        {month === currentMonth() && <UpcomingCard onManage={onManageRecurring} />}

        {backupDays != null && backupDays >= BACKUP_REMIND_DAYS && (
          <section className="flex items-center gap-3 rounded-3xl border-2 border-dashed border-amber-200 bg-amber-50 p-3.5 text-sm">
            <span className="animate-wiggle text-2xl">💾</span>
            <p className="flex-1 leading-snug">
              <span className="font-cute text-amber-800">
                {backupDays === Infinity ? '아직 백업한 적이 없어요!' : `백업한 지 ${backupDays}일 지났어요!`}
              </span>
              <br />
              <span className="text-xs text-amber-700">데이터는 이 폰에만 있어요.</span>
            </p>
            <button
              type="button"
              onClick={() => exportBackup().catch((e) => alert(`백업 실패: ${(e as Error).message}`))}
              className="press shrink-0 rounded-full bg-amber-400 px-4 py-2 font-cute text-white shadow-soft"
            >
              백업
            </button>
          </section>
        )}
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-cute text-lg">최근 내역 📝</h2>
          {txs.length > 0 && (
            <button type="button" onClick={onSeeAll} className="press font-cute text-sm text-rose-400">
              전체 보기 ›
            </button>
          )}
        </div>
        {txs.length === 0 ? (
          <div className="rounded-3xl bg-card p-8 text-center shadow-soft">
            <p className="text-5xl">🐷💤</p>
            <p className="mt-3 font-cute text-ink-soft">이 달에는 아직 내역이 없어요</p>
            <p className="mt-1 text-sm text-ink-soft">
              아래 <b className="text-rose-400">+</b> 버튼으로 첫 거래를 적어 보세요!
            </p>
          </div>
        ) : (
          <DayList transactions={txs} onSelect={onSelect} limit={10} />
        )}
      </section>

      {editingBudget && <BudgetEditor month={month} onClose={() => setEditingBudget(false)} />}
    </div>
  )
}
