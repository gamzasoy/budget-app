import { useEffect, useRef, useState } from 'react'
import { db } from '../db/db'
import { useAccounts, useCategories } from '../db/hooks'
import type { Transaction, TxType } from '../db/types'
import { today } from '../lib/date'
import { formatNumber, parseAmount } from '../lib/money'

const LAST_ACCOUNT_KEY = 'budget-app:lastAccountId'

interface Props {
  /** 수정할 거래. 없으면 새로 추가 */
  editing?: Transaction
  onClose: () => void
}

export function TransactionSheet({ editing, onClose }: Props) {
  const categories = useCategories()
  const accounts = useAccounts()

  const [type, setType] = useState<TxType>(editing?.type ?? 'expense')
  const [amount, setAmount] = useState(editing?.amount ?? 0)
  const [categoryId, setCategoryId] = useState<number | undefined>(editing?.categoryId)
  const [accountId, setAccountId] = useState<number | undefined>(
    editing?.accountId ?? (Number(localStorage.getItem(LAST_ACCOUNT_KEY)) || undefined),
  )
  const [date, setDate] = useState(editing?.date ?? today())
  const [memo, setMemo] = useState(editing?.memo ?? '')
  const [error, setError] = useState('')
  const amountRef = useRef<HTMLInputElement>(null)

  // 새 거래면 금액 칸에 바로 포커스
  useEffect(() => {
    if (!editing) amountRef.current?.focus()
  }, [editing])

  // 뒤로가기/ESC로 닫기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const visibleCats = (categories ?? []).filter(
    (c) => c.type === type && (!c.hidden || c.id === editing?.categoryId),
  )
  const selectedCat = visibleCats.find((c) => c.id === categoryId)
  const selectedAcc = accounts?.find((a) => a.id === accountId) ?? accounts?.[0]

  async function save() {
    if (amount <= 0) return setError('금액을 입력해 주세요.')
    if (!selectedCat) return setError('카테고리를 골라 주세요.')
    if (!selectedAcc) return setError('결제수단을 골라 주세요.')
    if (!date) return setError('날짜를 입력해 주세요.')

    const data = {
      type,
      amount,
      categoryId: selectedCat.id,
      accountId: selectedAcc.id,
      date,
      memo: memo.trim(),
    }
    if (editing) {
      await db.transactions.update(editing.id, data)
    } else {
      await db.transactions.add({ ...data, createdAt: Date.now() })
    }
    localStorage.setItem(LAST_ACCOUNT_KEY, String(selectedAcc.id))
    onClose()
  }

  async function remove() {
    if (!editing) return
    if (!confirm('이 거래를 삭제할까요?')) return
    await db.transactions.delete(editing.id)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? '거래 수정' : '거래 추가'}
        className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <div className="flex rounded-full bg-slate-100 p-1 text-sm font-semibold">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t)
                  setError('')
                }}
                className={`rounded-full px-4 py-1.5 ${
                  type === t
                    ? t === 'expense'
                      ? 'bg-white text-red-500 shadow'
                      : 'bg-white text-blue-600 shadow'
                    : 'text-slate-500'
                }`}
              >
                {t === 'expense' ? '지출' : '수입'}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} className="px-2 py-1 text-slate-500">
            닫기
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-4 pt-5">
          <label className="block">
            <span className="sr-only">금액</span>
            <div className="flex items-baseline gap-1 border-b-2 border-slate-200 pb-1 focus-within:border-blue-500">
              <input
                ref={amountRef}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={amount ? formatNumber(amount) : ''}
                onChange={(e) => {
                  setAmount(parseAmount(e.target.value))
                  setError('')
                }}
                className="w-full min-w-0 bg-transparent text-right text-3xl font-bold tabular-nums outline-none placeholder:text-slate-300"
              />
              <span className="text-xl font-semibold text-slate-500">원</span>
            </div>
          </label>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-500">카테고리</p>
            <div className="grid grid-cols-4 gap-2">
              {visibleCats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategoryId(c.id)
                    setError('')
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl border-2 py-2 text-xs ${
                    c.id === selectedCat?.id ? 'border-current font-semibold' : 'border-transparent bg-slate-50'
                  }`}
                  style={c.id === selectedCat?.id ? { color: c.color, backgroundColor: `${c.color}14` } : undefined}
                >
                  <span className="text-xl">{c.icon}</span>
                  <span className="text-slate-800">{c.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-500">결제수단</p>
            <div className="flex flex-wrap gap-2">
              {accounts?.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAccountId(a.id)}
                  className={`rounded-full px-4 py-1.5 text-sm ${
                    a.id === selectedAcc?.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {a.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 text-base">
            <label htmlFor="tx-date" className="text-xs font-semibold text-slate-500">날짜</label>
            <input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg bg-slate-50 px-3 py-2"
            />
            <label htmlFor="tx-memo" className="text-xs font-semibold text-slate-500">메모</label>
            <input
              id="tx-memo"
              value={memo}
              maxLength={50}
              placeholder="예: 점심 김치찌개"
              onChange={(e) => setMemo(e.target.value)}
              className="rounded-lg bg-slate-50 px-3 py-2"
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <div className="flex gap-2 border-t border-slate-100 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {editing && (
            <button
              type="button"
              onClick={remove}
              className="rounded-xl bg-red-50 px-5 py-3.5 font-semibold text-red-500"
            >
              삭제
            </button>
          )}
          <button
            type="button"
            onClick={save}
            className="flex-1 rounded-xl bg-blue-600 py-3.5 font-semibold text-white active:bg-blue-700"
          >
            {editing ? '수정' : '저장'}
          </button>
        </div>
      </div>
    </div>
  )
}
