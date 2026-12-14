export type Tab = 'home' | 'history' | 'stats' | 'settings'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: '홈', icon: '🏠' },
  { id: 'history', label: '내역', icon: '📋' },
  { id: 'stats', label: '통계', icon: '📊' },
  { id: 'settings', label: '설정', icon: '⚙️' },
]

interface Props {
  tab: Tab
  onChange: (tab: Tab) => void
}

export function BottomNav({ tab, onChange }: Props) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-md">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${
              tab === t.id ? 'font-semibold text-slate-900' : 'text-slate-400'
            }`}
          >
            <span className={`text-xl ${tab === t.id ? '' : 'grayscale opacity-60'}`}>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  )
}
