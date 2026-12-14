import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { BottomNav, type Tab } from './components/BottomNav'
import { LockScreen } from './components/LockScreen'
import { Toast, type ToastData } from './components/Toast'
import { TransactionSheet } from './components/TransactionSheet'
import { requestPersistentStorage } from './db/db'
import { runRecurring } from './db/recurring'
import type { Transaction } from './db/types'
import { currentMonth } from './lib/date'
import { loadLock, shouldLock } from './lib/pin'
import type { Preset } from './lib/templates'
import { HistoryPage } from './pages/HistoryPage'
import { HomePage } from './pages/HomePage'
import { SettingsPage } from './pages/SettingsPage'

// 차트 라이브러리가 커서 통계 탭을 열 때 불러온다.
const StatsPage = lazy(() => import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })))

type Sheet =
  | { open: false }
  | { open: true; editing?: Transaction; date?: string; preset?: Preset & { templateId?: number } }

export default function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [month, setMonth] = useState(currentMonth())
  const [sheet, setSheet] = useState<Sheet>({ open: false })
  const [toast, setToast] = useState<ToastData | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  const showMessage = useCallback((message: string) => setToast({ message }), [])

  // 앱 잠금: 열 때, 그리고 정한 시간 넘게 다른 앱에 있다가 돌아왔을 때
  const [locked, setLocked] = useState(() => loadLock() !== null)
  const hiddenAt = useRef<number | null>(null)
  useEffect(() => {
    const onChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current ??= Date.now()
        return
      }
      const cfg = loadLock()
      if (cfg && shouldLock(hiddenAt.current, Date.now(), cfg.delay)) setLocked(true)
      hiddenAt.current = null
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
  const lockConfig = locked ? loadLock() : null

  useEffect(() => {
    requestPersistentStorage().catch(() => {})
  }, [])

  // 앱을 열 때, 그리고 다시 돌아왔을 때(다음 날 등) 날짜가 된 고정지출을 적는다.
  useEffect(() => {
    const run = () =>
      runRecurring()
        .then((n) => n > 0 && setToast({ message: `🔁 고정지출 ${n}건을 자동으로 적었어요` }))
        .catch(() => {})
    run()
    const onVisible = () => document.visibilityState === 'visible' && run()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const openNew = (date?: string) => setSheet({ open: true, date })
  const openEdit = (tx: Transaction) => setSheet({ open: true, editing: tx })
  const closeSheet = useCallback(() => setSheet({ open: false }), [])

  const changeTab = (t: Tab) => {
    setTab(t)
    window.scrollTo(0, 0)
  }

  return (
    // 커버 화면: 한 단 / 펼친 화면(wide): 넓게 두 단
    <>
      {lockConfig && <LockScreen config={lockConfig} onUnlock={() => setLocked(false)} />}
      <div
        inert={!!lockConfig}
        aria-hidden={lockConfig ? true : undefined}
        className={`mx-auto min-h-dvh max-w-md px-3.5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-32 wide:max-w-5xl wide:px-8 wide:pt-6 ${lockConfig ? 'invisible' : ''}`}
      >
        {tab === 'home' && (
          <HomePage
            month={month}
            onMonthChange={setMonth}
            onSelect={openEdit}
            onSeeAll={() => changeTab('history')}
            onManageRecurring={() => changeTab('settings')}
            onOpenPreset={(preset) => setSheet({ open: true, preset })}
            onToast={setToast}
          />
        )}
        {tab === 'history' && (
          <HistoryPage
            month={month}
            onMonthChange={setMonth}
            onSelect={openEdit}
            onAdd={openNew}
            onToast={showMessage}
          />
        )}
        {tab === 'stats' && (
          <Suspense fallback={<p className="py-10 text-center font-cute text-ink-soft">🐷 불러오는 중…</p>}>
            <StatsPage month={month} onMonthChange={setMonth} />
          </Suspense>
        )}
        {tab === 'settings' && <SettingsPage onToast={showMessage} />}

        <BottomNav tab={tab} onChange={changeTab} onAdd={() => openNew()} />

        {sheet.open && (
          <TransactionSheet
            key={sheet.editing?.id ?? 'new'}
            editing={sheet.editing}
            initialDate={sheet.date}
            preset={sheet.preset}
            onClose={closeSheet}
            onAlert={showMessage}
          />
        )}
        {toast && <Toast {...toast} onDone={closeToast} />}
      </div>
    </>
  )
}
