import { useEffect, useRef } from 'react'
import { useCategoryMap } from '../db/hooks'
import { useMemoIndex } from '../db/memos'
import type { TxType } from '../db/types'
import { matchMemos, type MemoEntry } from '../lib/memo'
import { formatNumber } from '../lib/money'

interface Props {
  open: boolean
  query: string
  type: TxType
  categoryId?: number
  /** 고르면 금액도 채울 수 있을 때 칩에 금액을 보여준다 */
  showAmount?: boolean
  onPick: (e: MemoEntry) => void
}

/** 메모 칸 아래에 뜨는 "최근 메모" 칩 */
export function MemoSuggestions({ open, query, type, categoryId, showAmount, onPick }: Props) {
  const index = useMemoIndex()
  const catMap = useCategoryMap()
  const ref = useRef<HTMLDivElement>(null)
  const items = open ? matchMemos(index, query, { type, categoryId, limit: 6 }) : []
  const visible = items.length > 0

  // 키보드에 가려지지 않게
  useEffect(() => {
    if (visible) ref.current?.scrollIntoView?.({ block: 'nearest' })
  }, [visible])

  if (!visible) return null
  return (
    <div
      ref={ref}
      role="listbox"
      aria-label="최근 메모"
      className="-mx-4 flex gap-1.5 overflow-x-auto px-4 py-0.5 wide:mx-0 wide:px-0"
    >
      {items.map((e) => (
        <button
          key={e.memo}
          type="button"
          role="option"
          aria-selected={false}
          // 메모 칸에서 포커스가 빠지지 않게 (키보드 유지)
          onPointerDown={(ev) => ev.preventDefault()}
          onMouseDown={(ev) => ev.preventDefault()}
          onClick={() => onPick(e)}
          className="press flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm text-ink shadow-soft ring-1 ring-rose-100"
        >
          <span className="text-xs">{catMap.get(e.categoryId)?.icon ?? '🕘'}</span>
          <span className="max-w-32 truncate">{e.memo}</span>
          {showAmount && e.amount > 0 && <span className="text-xs text-ink-soft">{formatNumber(e.amount)}</span>}
        </button>
      ))}
    </div>
  )
}
