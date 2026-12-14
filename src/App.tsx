import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { BottomNav, type Tab } from './components/BottomNav'
import { TransactionSheet } from './components/TransactionSheet'
import { requestPersistentStorage } from './db/db'
import type { Transaction } from './db/types'
import { currentMonth } from './lib/date'
import { HistoryPage } from './pages/HistoryPage'
import { HomePage } from './pages/HomePage'
import { SettingsPage } from './pages/SettingsPage'

// 차트 라이브러리가 커서 통계 탭을 열 때 불러온다.
const StatsPage = lazy(() => import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })))

type Sheet = { open: false } | { open: true; editing?: Transaction }

export default function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [month, setMonth] = useState(currentMonth())
  const [sheet, setSheet] = useState<Sheet>({ open: false })

  useEffect(() => {
    requestPersistentStorage().catch(() => {})
  }, [])

  const openNew = () => setSheet({ open: true })
  const openEdit = (tx: Transaction) => setSheet({ open: true, editing: tx })
  const closeSheet = useCallback(() => setSheet({ open: false }), [])

  const changeTab = (t: Tab) => {
    setTab(t)
    window.scrollTo(0, 0)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">
      {tab === 'home' && (
        <HomePage month={month} onMonthChange={setMonth} onSelect={openEdit} onSeeAll={() => changeTab('history')} />
      )}
      {tab === 'history' && <HistoryPage month={month} onMonthChange={setMonth} onSelect={openEdit} />}
      {tab === 'stats' && (
        <Suspense fallback={<p className="py-10 text-center text-sm text-slate-400">불러오는 중…</p>}>
          <StatsPage month={month} onMonthChange={setMonth} />
        </Suspense>
      )}
      {tab === 'settings' && <SettingsPage />}

      {tab !== 'settings' && (
        <button
          type="button"
          aria-label="거래 추가"
          onClick={openNew}
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-30 flex h-14 w-14 translate-x-[calc(min(50vw,14rem)-4.5rem)] items-center justify-center rounded-full bg-blue-600 text-3xl text-white shadow-lg active:bg-blue-700"
        >
          +
        </button>
      )}

      <BottomNav tab={tab} onChange={changeTab} />

      {sheet.open && <TransactionSheet key={sheet.editing?.id ?? 'new'} editing={sheet.editing} onClose={closeSheet} />}
    </div>
  )
}
