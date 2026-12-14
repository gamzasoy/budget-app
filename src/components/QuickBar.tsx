import { useCategoryMap } from '../db/hooks'
import { pinPreset, quickAdd, undoQuickAdd, useSuggestions, useTemplates } from '../db/templates'
import type { Template } from '../db/types'
import { formatNumber, formatWon } from '../lib/money'
import { presetLabel, type Preset } from '../lib/templates'
import type { ToastData } from './Toast'

interface Props {
  /** 금액이 없는 즐겨찾기: 입력창을 채워서 연다 */
  onOpen: (preset: Preset & { templateId?: number }) => void
  onToast: (t: ToastData) => void
  onManage: () => void
}

/** 홈: 즐겨찾기 한 번에 적기 */
export function QuickBar({ onOpen, onToast, onManage }: Props) {
  const templates = useTemplates()
  const suggestions = useSuggestions(3)
  const extra = suggestions.slice(0, 2)
  const catMap = useCategoryMap()

  if (templates === undefined) return null
  if (templates.length === 0 && suggestions.length === 0) return null

  async function tap(t: Template) {
    if (!t.amount) return onOpen({ ...t, templateId: t.id })
    const { id, alert } = await quickAdd(t)
    const name = presetLabel(t, catMap)
    onToast({
      message: alert ?? `⭐ ${name} ${formatWon(t.amount)} 적었어요`,
      action: { label: '되돌리기', run: () => void undoQuickAdd(id, t.id) },
    })
  }

  async function pin(s: Preset) {
    await pinPreset(s)
    onToast({ message: `⭐ 즐겨찾기에 넣었어요: ${presetLabel(s, catMap)}` })
  }

  return (
    <section className="rounded-[28px] bg-card p-3 shadow-soft">
      <div className="flex items-center justify-between px-1">
        <h2 className="font-cute">⭐ 한 번에 적기</h2>
        {templates.length > 0 && (
          <button type="button" onClick={onManage} className="press font-cute text-xs text-rose-400">
            편집 ›
          </button>
        )}
      </div>

      {templates.length > 0 ? (
        <div className="-mx-3 mt-2 flex gap-2 overflow-x-auto px-3 pb-1 wide:flex-wrap wide:overflow-visible">
          {templates.map((t) => {
            const c = catMap.get(t.categoryId)
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => tap(t)}
                className="press flex w-[4.75rem] shrink-0 flex-col items-center gap-0.5 rounded-2xl py-2"
                style={{ backgroundColor: `${c?.color ?? '#94a3b8'}1f` }}
              >
                <span className="text-2xl">{c?.icon ?? '⭐'}</span>
                <span className="w-full truncate px-1 text-center font-cute text-xs text-ink">
                  {presetLabel(t, catMap)}
                </span>
                <span
                  className={`font-cute text-[11px] tabular-nums ${t.type === 'income' ? 'text-sky-600' : t.type === 'saving' ? 'text-emerald-600' : 'text-ink-soft'}`}
                >
                  {t.amount ? formatNumber(t.amount) : '금액 입력'}
                </span>
              </button>
            )
          })}
          {/* 아직 즐겨찾기가 아닌 자주 쓴 거래: 눌러서 추가 */}
          {extra.map((s, i) => {
            const c = catMap.get(s.categoryId)
            return (
              <button
                key={`s${i}`}
                type="button"
                onClick={() => pin(s)}
                aria-label={`${presetLabel(s, catMap)} 즐겨찾기에 추가`}
                className="press flex w-[4.75rem] shrink-0 flex-col items-center gap-0.5 rounded-2xl border-2 border-dashed border-amber-200 py-1.5 opacity-80"
              >
                <span className="text-2xl grayscale-[40%]">{c?.icon ?? '⭐'}</span>
                <span className="w-full truncate px-1 text-center font-cute text-xs text-ink-soft">
                  {presetLabel(s, catMap)}
                </span>
                <span className="font-cute text-[11px] text-amber-600">⭐+ 추가</span>
              </button>
            )
          })}
        </div>
      ) : (
        <>
          <p className="mt-1 px-1 text-xs text-ink-soft">자주 쓰는 거래를 즐겨찾기로 만들면 한 번에 적을 수 있어요 🐷</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => pin(s)}
                className="press flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1.5 font-cute text-sm text-amber-800"
              >
                <span>{catMap.get(s.categoryId)?.icon}</span>
                <span className="max-w-24 truncate">{presetLabel(s, catMap)}</span>
                <span className="text-xs text-amber-600">⭐+</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
