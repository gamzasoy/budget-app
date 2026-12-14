import { useEffect, useState } from 'react'
import { useAccounts, useCategories } from '../db/hooks'
import { addTemplate, deleteTemplate, updateTemplate } from '../db/templates'
import type { Template, TxType } from '../db/types'
import { formatNumber, parseAmount } from '../lib/money'
import { MemoSuggestions } from './MemoSuggestions'

interface Props {
  editing?: Template
  onClose: () => void
}

export function TemplateEditor({ editing, onClose }: Props) {
  const categories = useCategories()
  const accounts = useAccounts()
  const [type, setType] = useState<TxType>(editing?.type ?? 'expense')
  const [name, setName] = useState(editing?.name ?? '')
  const [memo, setMemo] = useState(editing?.memo ?? '')
  const [amount, setAmount] = useState(editing?.amount ?? 0)
  const [categoryId, setCategoryId] = useState<number | undefined>(editing?.categoryId)
  const [accountId, setAccountId] = useState<number | undefined>(editing?.accountId)
  const [error, setError] = useState('')
  const [memoOpen, setMemoOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const cats = (categories ?? []).filter((c) => c.type === type && (!c.hidden || c.id === editing?.categoryId))
  const selectedCat = cats.find((c) => c.id === categoryId)
  const selectedAcc = accounts?.find((a) => a.id === accountId) ?? accounts?.[0]

  async function save() {
    if (!selectedCat) return setError('카테고리를 골라 주세요.')
    if (!selectedAcc) return setError('결제수단을 골라 주세요.')
    const input = {
      name: name.trim(),
      type,
      amount,
      categoryId: selectedCat.id,
      accountId: selectedAcc.id,
      memo: memo.trim(),
    }
    if (editing) await updateTemplate(editing.id, input)
    else await addTemplate(input)
    onClose()
  }

  async function remove() {
    if (!editing) return
    if (!confirm('이 즐겨찾기를 지울까요? (적어 둔 거래는 그대로예요)')) return
    await deleteTemplate(editing.id)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink/30 backdrop-blur-[2px] wide:items-center wide:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? '즐겨찾기 수정' : '즐겨찾기 추가'}
        className="animate-pop flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-[32px] bg-cream wide:max-h-[90dvh] wide:max-w-2xl wide:rounded-[32px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-rose-200 wide:hidden" />
        <div className="flex items-center justify-between gap-2 px-4 pt-2.5">
          <div className="flex rounded-full bg-white p-1 shadow-soft">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`press rounded-full px-4 py-1.5 font-cute ${
                  type === t ? (t === 'expense' ? 'bg-rose-400 text-white' : 'bg-sky-400 text-white') : 'text-ink-soft'
                }`}
              >
                {t === 'expense' ? '💸 지출' : '💰 수입'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-ink-soft shadow-soft"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-3 short:space-y-3 wide:grid wide:grid-cols-2 wide:items-start wide:gap-4 wide:space-y-0">
          <div className="space-y-2">
            <div className="rounded-3xl bg-white px-4 py-3 shadow-soft">
              <span className="font-cute text-xs text-ink-soft">금액 (비우면 그때그때 입력)</span>
              <div className="flex items-baseline gap-1">
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label="금액"
                  placeholder="그때그때"
                  value={amount ? formatNumber(amount) : ''}
                  onChange={(e) => setAmount(parseAmount(e.target.value))}
                  className={`w-full min-w-0 bg-transparent text-right font-cute text-3xl tabular-nums outline-none placeholder:text-xl placeholder:text-rose-200 ${
                    type === 'income' ? 'text-sky-500' : 'text-ink'
                  }`}
                />
                <span className="font-cute text-lg text-ink-soft">원</span>
              </div>
            </div>
            <label className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-1.5 shadow-soft">
              <span className="shrink-0 font-cute text-sm text-ink-soft">✏️ 메모</span>
              <input
                aria-label="메모"
                value={memo}
                maxLength={50}
                placeholder="아아"
                autoComplete="off"
                onFocus={() => setMemoOpen(true)}
                onBlur={() => setMemoOpen(false)}
                onChange={(e) => {
                  setMemo(e.target.value)
                  setMemoOpen(true)
                }}
                className="min-w-0 flex-1 bg-transparent py-1 outline-none placeholder:text-ink-soft/50"
              />
            </label>
            <MemoSuggestions
              open={memoOpen}
              query={memo}
              type={type}
              categoryId={selectedCat?.id}
              onPick={(e) => {
                setMemo(e.memo)
                setMemoOpen(false)
                if (!selectedCat && cats.some((c) => c.id === e.categoryId)) setCategoryId(e.categoryId)
              }}
            />
            <label className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-1.5 shadow-soft">
              <span className="shrink-0 font-cute text-sm text-ink-soft">🏷 버튼 이름</span>
              <input
                aria-label="버튼 이름"
                value={name}
                maxLength={10}
                placeholder="비우면 메모로"
                onChange={(e) => setName(e.target.value)}
                className="min-w-0 flex-1 bg-transparent py-1 outline-none placeholder:text-ink-soft/50"
              />
            </label>
          </div>

          <div className="space-y-3">
            <div>
              <p className="mb-2 px-1 font-cute text-sm text-ink-soft">카테고리</p>
              <div className="grid grid-cols-4 gap-2 min-[400px]:grid-cols-5 wide:grid-cols-4">
                {cats.map((c) => {
                  const on = c.id === selectedCat?.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setCategoryId(c.id)
                        setError('')
                      }}
                      className={`press flex flex-col items-center gap-0.5 rounded-2xl border-2 py-1.5 ${
                        on ? 'border-current' : 'border-transparent bg-white shadow-soft'
                      }`}
                      style={on ? { color: c.color, backgroundColor: `${c.color}1f` } : undefined}
                    >
                      <span className="text-xl">{c.icon}</span>
                      <span className="font-cute text-[12px] text-ink">{c.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <p className="mb-2 px-1 font-cute text-sm text-ink-soft">무엇으로?</p>
              <div className="flex flex-wrap gap-1.5">
                {accounts?.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAccountId(a.id)}
                    className={`press rounded-full px-3.5 py-1.5 font-cute text-sm ${
                      a.id === selectedAcc?.id ? 'bg-ink text-white' : 'bg-white text-ink-soft shadow-soft'
                    }`}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {error && <p className="px-1 font-cute text-sm text-rose-500">🐷 {error}</p>}
        </div>

        <div className="flex gap-2 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {editing && (
            <button
              type="button"
              onClick={remove}
              className="press rounded-2xl bg-white px-5 py-3.5 font-cute text-rose-500 shadow-soft"
            >
              🗑 삭제
            </button>
          )}
          <button
            type="button"
            onClick={save}
            className="press flex-1 rounded-2xl bg-amber-400 py-3.5 font-cute text-lg text-white shadow-cute active:bg-amber-500"
          >
            {editing ? '고쳤어요!' : '⭐ 즐겨찾기 만들기'}
          </button>
        </div>
      </div>
    </div>
  )
}
