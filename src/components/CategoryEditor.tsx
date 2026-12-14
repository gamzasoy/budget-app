import { useState } from 'react'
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
    const used = await db.transactions.where('categoryId').equals(editing.id).count()
    if (used > 0) {
      if (confirm(`이 카테고리로 적은 거래가 ${used}건 있어서 지울 수 없어요.\n대신 숨길까요? (기존 내역은 그대로 남아요)`)) {
        await db.categories.update(editing.id, { hidden: true })
        onClose()
      }
      return
    }
    if (!confirm(`'${editing.name}' 카테고리를 삭제할까요?`)) return
    await db.categories.delete(editing.id)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md space-y-4 rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold">
          {editing ? '카테고리 수정' : `${type === 'expense' ? '지출' : '수입'} 카테고리 추가`}
        </h3>
        <div className="flex gap-2">
          <input
            aria-label="아이콘(이모지)"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            className="w-16 rounded-xl bg-slate-50 py-2.5 text-center text-2xl"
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
            className="flex-1 rounded-xl bg-slate-50 px-4 text-base"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {COLOR_CHOICES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`색 ${c}`}
              onClick={() => setColor(c)}
              className={`h-8 w-8 rounded-full ${color === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-2">
          {editing && (
            <button type="button" onClick={remove} className="rounded-xl bg-red-50 px-5 py-3 font-semibold text-red-500">
              삭제
            </button>
          )}
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-5 py-3 font-semibold">
            취소
          </button>
          <button type="button" onClick={save} className="flex-1 rounded-xl bg-blue-600 py-3 font-semibold text-white">
            저장
          </button>
        </div>
      </div>
    </div>
  )
}
