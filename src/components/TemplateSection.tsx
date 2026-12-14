import { useState } from 'react'
import { useAccountMap, useCategoryMap } from '../db/hooks'
import { moveTemplate, pinPreset, useSuggestions, useTemplates } from '../db/templates'
import type { Template } from '../db/types'
import { formatWon } from '../lib/money'
import { presetLabel } from '../lib/templates'
import { TemplateEditor } from './TemplateEditor'

/** 설정 화면의 즐겨찾기 거래 */
export function TemplateSection() {
  const templates = useTemplates()
  const suggestions = useSuggestions(4)
  const catMap = useCategoryMap()
  const accMap = useAccountMap()
  const [editing, setEditing] = useState<Template | 'new' | null>(null)
  const list = templates ?? []

  return (
    <section>
      <h2 className="mb-2 px-1 font-cute text-ink-soft">⭐ 즐겨찾기 거래</h2>
      <div className="overflow-hidden rounded-[28px] bg-white shadow-soft">
        <ul className="p-1.5">
          {list.map((t, i) => {
            const c = catMap.get(t.categoryId)
            return (
              <li key={t.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditing(t)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2.5 py-2 text-left active:bg-rose-50"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg"
                    style={{ backgroundColor: `${c?.color ?? '#94a3b8'}26` }}
                  >
                    {c?.icon ?? '⭐'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{presetLabel(t, catMap)}</span>
                    <span className="block truncate text-xs text-ink-soft">
                      {[
                        t.amount ? formatWon(t.amount) : '금액은 그때그때',
                        accMap.get(t.accountId)?.name,
                        t.useCount ? `${t.useCount}번 씀` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="앞으로"
                  disabled={i === 0}
                  onClick={() => moveTemplate(list, i, -1)}
                  className="h-8 w-8 rounded-lg text-ink-soft disabled:opacity-20"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="뒤로"
                  disabled={i === list.length - 1}
                  onClick={() => moveTemplate(list, i, 1)}
                  className="mr-1 h-8 w-8 rounded-lg text-ink-soft disabled:opacity-20"
                >
                  ↓
                </button>
              </li>
            )
          })}
        </ul>
        {list.length === 0 && (
          <p className="px-4 pb-2 text-center text-sm text-ink-soft">
            커피, 버스처럼 자주 적는 거래를 즐겨찾기로 만들면 홈에서 한 번에 적을 수 있어요 ⭐
          </p>
        )}
        {suggestions.length > 0 && (
          <div className="border-t border-dashed border-rose-100 px-4 py-3">
            <p className="mb-2 font-cute text-xs text-ink-soft">🕘 최근에 자주 쓴 거래 · 눌러서 바로 추가</p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => pinPreset(s)}
                  className="press flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1.5 font-cute text-sm text-amber-800"
                >
                  <span>{catMap.get(s.categoryId)?.icon}</span>
                  <span className="max-w-28 truncate">{presetLabel(s, catMap)}</span>
                  <span className="text-xs text-amber-600">{s.count}번 · ⭐+</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="w-full border-t border-rose-50 py-3 font-cute text-rose-400"
        >
          + 즐겨찾기 추가
        </button>
      </div>
      {editing && (
        <TemplateEditor editing={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />
      )}
    </section>
  )
}
