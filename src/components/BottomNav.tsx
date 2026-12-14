export type Tab = 'home' | 'history' | 'stats' | 'settings'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: '홈', icon: '🏡' },
  { id: 'history', label: '내역', icon: '📒' },
  { id: 'stats', label: '통계', icon: '📊' },
  { id: 'settings', label: '설정', icon: '🎀' },
]

interface Props {
  tab: Tab
  onChange: (tab: Tab) => void
  onAdd: () => void
}

/** 떠 있는 알약 모양 탭바. 가운데에 + 버튼 */
export function BottomNav({ tab, onChange, onAdd }: Props) {
  const item = (t: (typeof TABS)[number]) => {
    const active = tab === t.id
    return (
      <button
        key={t.id}
        type="button"
        onClick={() => onChange(t.id)}
        aria-current={active ? 'page' : undefined}
        className="press flex flex-1 flex-col items-center gap-0.5 py-1.5"
      >
        <span
          className={`flex h-8 w-12 items-center justify-center rounded-full text-xl transition-colors ${
            active ? 'bg-rose-100' : 'opacity-50 grayscale-[60%]'
          }`}
        >
          {t.icon}
        </span>
        <span className={`font-cute text-[12px] ${active ? 'text-rose-500' : 'text-ink-soft'}`}>{t.label}</span>
      </button>
    )
  }

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-md items-center rounded-[28px] border border-rose-100 bg-white/95 px-1 shadow-cute backdrop-blur">
        {TABS.slice(0, 2).map(item)}
        <button
          type="button"
          aria-label="거래 추가"
          onClick={onAdd}
          className="press -mt-7 mx-1 flex h-15 w-15 shrink-0 items-center justify-center rounded-full border-4 border-cream bg-rose-400 text-3xl font-bold text-white shadow-cute active:bg-rose-500"
        >
          +
        </button>
        {TABS.slice(2).map(item)}
      </div>
    </nav>
  )
}
