import { useState } from 'react'
import { txType } from '../lib/txType'
import { db } from '../db/db'
import { COLOR_CHOICES } from '../db/defaults'
import type { Category, TxType } from '../db/types'

interface Props {
  type: TxType
  editing?: Category
  nextOrder: number
  onClose: () => void
}

export function CategoryEditor({ type, editing, nextOrder, onClose }: Props) {
  const [name, setName] = useState(editing?.name ?? '')
  const [icon, setIcon] = useState(editing?.icon ?? '📌')
  const [color, setColor] = useState(editing?.color ?? COLOR_CHOICES[0])
  const [error, setError] = useState('')

  async function save() {
    const n = name.trim()
    if (!n) return setError('이름을 입력해 주세요.')
    // 이모지 한 글자(결합 문자 포함)만 남긴다.
    const seg = [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(icon.trim())]
    const ic = seg[0]?.segment ?? '📌'
    if (editing) {
      await db.categories.update(editing.id, { name: n, icon: ic, color })
    } else {
      await db.categories.add({ name: n, icon: ic, color, type, order: nextOrder, hidden: false })
    }
    onClose()
  }

  async function remove() {
    if (!editing) return
    const rules = await db.recurrings.where('categoryId').equals(editing.id).count()
    if (rules > 0) {
      alert(`이 카테고리를 쓰는 고정지출이 ${rules}개 있어요.\n설정 → 고정지출에서 먼저 바꾸거나 지워 주세요.`)
      return
    }
    const used = await db.transactions.where('categoryId').equals(editing.id).count()
    if (used > 0) {
      if (confirm(`이 카테고리로 적은 거래가 ${used}건 있어서 지울 수 없어요.\n대신 숨길까요? (기존 내역은 그대로 남아요)`)) {
        await db.categories.update(editing.id, { hidden: true })
        onClose()
      }
      return
    }
    if (!confirm(`'${editing.name}' 카테고리를 삭제할까요?`)) return
    await db.transaction('rw', db.categories, db.budgets, db.templates, async () => {
      await db.categories.delete(editing.id)
      await db.budgets.where('categoryId').equals(editing.id).delete()
      await db.templates.where('categoryId').equals(editing.id).delete()
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim/30 backdrop-blur-[2px] wide:items-center wide:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="animate-pop w-full max-w-md space-y-4 rounded-t-[32px] bg-cream p-5 wide:rounded-[32px] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-cute text-xl">
          {editing ? '카테고리 수정' : `${txType(type).label} 카테고리 추가`}
        </h3>
        <div className="flex gap-2">
          <input
            aria-label="아이콘(이모지)"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            className="w-16 rounded-2xl bg-card py-2.5 text-center text-2xl shadow-soft"
          />
          <input
            aria-label="이름"
            value={name}
            maxLength={10}
            placeholder="이름"
            autoFocus={!editing}
            onChange={(e) => {
              setName(e.target.value)
              setError('')
            }}
            className="flex-1 rounded-2xl bg-card px-4 text-base shadow-soft outline-none focus:ring-2 focus:ring-rose-200"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {COLOR_CHOICES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`색 ${c}`}
              onClick={() => setColor(c)}
              className={`press h-8 w-8 rounded-full ${color === c ? 'ring-2 ring-ink ring-offset-2 ring-offset-cream' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        {error && <p className="font-cute text-sm text-rose-500">{error}</p>}
        <div className="flex gap-2">
          {editing && (
            <button type="button" onClick={remove} className="press rounded-2xl bg-card px-4 py-3 font-cute text-rose-500 shadow-soft">
              삭제
            </button>
          )}
          <button type="button" onClick={onClose} className="press rounded-2xl bg-card px-4 py-3 font-cute text-ink-soft shadow-soft">
            취소
          </button>
          <button type="button" onClick={save} className="press flex-1 rounded-2xl bg-rose-400 py-3 font-cute text-white shadow-cute">
            저장
          </button>
        </div>
      </div>
    </div>
  )
}
