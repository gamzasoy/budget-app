import { useEffect, useRef, useState } from 'react'
import { txType } from '../lib/txType'
import { TypeToggle } from './TypeToggle'
import { budgetAlert, snapshotSpending } from '../db/budgets'
import { db } from '../db/db'
import { useAccounts, useCategories } from '../db/hooks'
import type { Transaction, TxType } from '../db/types'
import { monthOf, today } from '../lib/date'
import { formatNumber, parseAmount } from '../lib/money'
import { describeDay } from '../lib/recurring'
import { presetLabel, type Preset } from '../lib/templates'
import { markUsed, pinPreset, useSuggestions, useTemplates } from '../db/templates'
import { useCategoryMap } from '../db/hooks'
import { MemoSuggestions } from './MemoSuggestions'
import type { MemoEntry } from '../lib/memo'

const LAST_ACCOUNT_KEY = 'budget-app:lastAccountId'

interface Props {
  /** 수정할 거래. 없으면 새로 추가 */
  editing?: Transaction
  /** 새로 추가할 때 미리 채울 날짜 */
  initialDate?: string
  /** 즐겨찾기 등으로 미리 채울 값 */
  preset?: Preset & { templateId?: number }
  onClose: () => void
  /** 예산 경계를 넘었을 때 알림 */
  onAlert?: (message: string) => void
}

export function TransactionSheet({ editing, initialDate, preset, onClose, onAlert }: Props) {
  const categories = useCategories()
  const accounts = useAccounts()

  const init = editing ?? preset
  const [type, setType] = useState<TxType>(init?.type ?? 'expense')
  const [amount, setAmount] = useState(init?.amount ?? 0)
  const [categoryId, setCategoryId] = useState<number | undefined>(init?.categoryId)
  const [accountId, setAccountId] = useState<number | undefined>(
    init?.accountId ?? (Number(localStorage.getItem(LAST_ACCOUNT_KEY)) || undefined),
  )
  const [date, setDate] = useState(editing?.date ?? initialDate ?? today())
  const [memo, setMemo] = useState(init?.memo ?? '')
  const [refundOn, setRefund] = useState(editing?.refund === true)
  /** 환급은 지출에만 있다 */
  const refund = refundOn && type === 'expense'
  const [repeat, setRepeat] = useState(false)
  const [pin, setPin] = useState(false)
  const [memoOpen, setMemoOpen] = useState(false)
  const [usedTemplate, setUsedTemplate] = useState<number | undefined>(preset?.templateId)
  const templates = useTemplates()
  const suggestions = useSuggestions(4)
  const catMap = useCategoryMap()

  /** 즐겨찾기/자주 쓴 거래로 칸을 채운다. 금액이 없으면 금액 칸으로 */
  function applyPreset(p: Preset, templateId?: number) {
    setType(p.type)
    setAmount(p.amount)
    setCategoryId(p.categoryId)
    setAccountId(p.accountId)
    setMemo(p.memo)
    setUsedTemplate(templateId)
    setError('')
    if (!p.amount) amountRef.current?.focus()
  }
  /** 최근 메모를 고르면 메모를 넣고, 비어 있는 카테고리·금액도 채운다 */
  function pickMemo(e: MemoEntry) {
    setMemo(e.memo)
    setMemoOpen(false)
    if (categoryId === undefined || !visibleCats.some((c) => c.id === categoryId)) {
      if (visibleCats.some((c) => c.id === e.categoryId)) setCategoryId(e.categoryId)
    }
    if (!amount && e.amount) setAmount(e.amount)
    setError('')
  }
  const [error, setError] = useState('')
  const amountRef = useRef<HTMLInputElement>(null)

  // 새 거래면 금액 칸에 바로 포커스 (즐겨찾기로 금액까지 채워졌으면 그대로)
  useEffect(() => {
    if (!editing && !preset?.amount) amountRef.current?.focus()
  }, [editing, preset])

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
    const month = monthOf(date)
    // 환급은 지출을 줄이기만 하니 예산 알림을 볼 필요가 없다
    const before = type === 'expense' && !refund ? await snapshotSpending(month) : null
    if (editing) {
      // 환급을 끄면 필드를 지운다 (undefined로 update하면 Dexie가 키를 지운다)
      await db.transactions.update(editing.id, { ...data, refund: refund ? true : undefined })
    } else if (refund) {
      await db.transactions.add({ ...data, refund: true, createdAt: Date.now() })
    } else if (repeat) {
      // 이 거래를 첫 번째로 하는 고정지출 규칙을 같이 만든다
      await db.transaction('rw', db.recurrings, db.transactions, async () => {
        const { date: _d, ...rule } = data
        const recurringId = await db.recurrings.add({
          ...rule,
          day: Number(date.slice(8)),
          startDate: date,
          lastDate: date,
          paused: false,
          createdAt: Date.now(),
        })
        await db.transactions.add({ ...data, createdAt: Date.now(), recurringId })
      })
    } else {
      await db.transactions.add({ ...data, createdAt: Date.now() })
    }
    localStorage.setItem(LAST_ACCOUNT_KEY, String(selectedAcc.id))
    if (usedTemplate !== undefined && !editing) await markUsed(usedTemplate)
    if (pin && !refund) await pinPreset({ type, amount, categoryId: selectedCat.id, accountId: selectedAcc.id, memo: memo.trim() })
    const alertMsg = before ? await budgetAlert(month, before, selectedCat.id, selectedCat.name) : null
    onClose()
    if (alertMsg) onAlert?.(alertMsg)
    else if (pin && !refund) onAlert?.('⭐ 즐겨찾기에 추가했어요. 홈에서 한 번에 적을 수 있어요!')
  }

  async function remove() {
    if (!editing) return
    if (!confirm('이 거래를 삭제할까요?')) return
    await db.transactions.delete(editing.id)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-scrim/30 backdrop-blur-[2px] wide:items-center wide:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? '거래 수정' : '거래 추가'}
        className="animate-pop flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-[32px] bg-cream wide:max-h-[90dvh] wide:max-w-2xl wide:rounded-[32px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-rose-200 wide:hidden" />
        <div className="flex items-center justify-between px-4 pt-2.5">
          <TypeToggle
            value={type}
            onChange={(t) => {
              setType(t)
                  setError('')
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="press flex h-9 w-9 items-center justify-center rounded-full bg-card text-ink-soft shadow-soft"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-3 pt-4 short:space-y-3 short:pt-3">
          {!editing && ((templates?.length ?? 0) > 0 || suggestions.length > 0) && (
            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5" aria-label="즐겨찾기와 자주 쓴 거래">
              {[
                ...(templates ?? []).map((t) => ({ key: `t${t.id}`, star: true, p: t as Preset, id: t.id, name: t.name })),
                ...suggestions.map((s, i) => ({ key: `s${i}`, star: false, p: s as Preset, id: undefined, name: '' })),
              ].map(({ key, star, p, id, name }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(p, id)}
                  className={`press flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 font-cute text-sm shadow-soft ${
                    star ? 'bg-amber-50 text-amber-800' : 'bg-card text-ink-soft'
                  }`}
                >
                  <span className="text-xs">{star ? '⭐' : '🕘'}</span>
                  <span>{catMap.get(p.categoryId)?.icon}</span>
                  <span className="max-w-24 truncate">{presetLabel({ name, memo: p.memo, categoryId: p.categoryId }, catMap)}</span>
                  {p.amount > 0 && <span className="text-xs opacity-70">{formatNumber(p.amount)}</span>}
                </button>
              ))}
            </div>
          )}
          <label className="block rounded-3xl bg-card px-4 py-3 shadow-soft focus-within:ring-2 focus-within:ring-rose-200">
            <span className="font-cute text-xs text-ink-soft">{refund ? '얼마 돌려받았나요?' : '얼마였나요?'}</span>
            <div className="flex items-baseline gap-1">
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
                className={`w-full min-w-0 bg-transparent text-right font-cute text-4xl tabular-nums outline-none placeholder:text-rose-200 short:text-3xl ${
                  refund ? 'text-emerald-600' : txType(type).text
                }`}
              />
              <span className="font-cute text-xl text-ink-soft">원</span>
            </div>
          </label>

          <div className="wide:grid wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] wide:gap-4">
            <div>
              <p className="mb-2 px-1 font-cute text-sm text-ink-soft">
                {refund ? '어떤 지출을 돌려받았나요?' : '어디에 썼나요?'}
              </p>
              <div className="grid grid-cols-4 gap-2 min-[400px]:grid-cols-5 wide:grid-cols-4">
                {visibleCats.map((c) => {
                  const on = c.id === selectedCat?.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCategoryId(c.id)
                        setError('')
                      }}
                      aria-pressed={on}
                      className={`press flex flex-col items-center gap-0.5 rounded-2xl border-2 py-2 short:py-1.5 ${
                        on ? 'border-current' : 'border-transparent bg-card shadow-soft'
                      }`}
                      style={on ? { color: c.color, backgroundColor: `${c.color}1f` } : undefined}
                    >
                      <span className={`text-2xl short:text-xl ${on ? 'animate-pop' : ''}`}>{c.icon}</span>
                      <span className="font-cute text-[12px] text-ink">{c.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-4 space-y-4 short:mt-3 short:space-y-3 wide:mt-0">
              <div>
                <p className="mb-2 px-1 font-cute text-sm text-ink-soft">무엇으로?</p>
                <div className="flex flex-wrap gap-1.5">
                  {accounts?.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAccountId(a.id)}
                      className={`press rounded-full px-3.5 py-1.5 font-cute text-sm ${
                        a.id === selectedAcc?.id ? 'bg-ink text-cream' : 'bg-card text-ink-soft shadow-soft'
                      }`}
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-3 rounded-2xl bg-card px-3.5 py-1.5 shadow-soft">
                  <span className="font-cute text-sm text-ink-soft">📅 날짜</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent py-1 outline-none"
                  />
                </label>
                <label className="flex items-center gap-3 rounded-2xl bg-card px-3.5 py-1.5 shadow-soft">
                  <span className="shrink-0 font-cute text-sm text-ink-soft">✏️ 메모</span>
                  <input
                    id="tx-memo"
                    value={memo}
                    maxLength={50}
                    placeholder="점심 김치찌개"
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
                  showAmount={!amount}
                  onPick={pickMemo}
                />
                {type === 'expense' && !(editing?.recurringId !== undefined) && (
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-card px-3.5 py-2.5 shadow-soft">
                    <span className="font-cute text-sm text-ink-soft">💚 환급·환불이에요</span>
                    <span className="ml-auto text-[11px] text-ink-soft">{refund ? '이 카테고리 지출에서 빠져요' : ''}</span>
                    <input
                      type="checkbox"
                      checked={refundOn}
                      onChange={(e) => setRefund(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className="relative h-6 w-10 shrink-0 rounded-full bg-rose-100 transition-colors peer-checked:bg-emerald-500 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-300"
                    />
                  </label>
                )}
                {!refund && (
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-card px-3.5 py-2.5 shadow-soft">
                  <span className="font-cute text-sm text-ink-soft">⭐ 즐겨찾기에도 추가</span>
                  <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} className="peer sr-only" />
                  <span
                    aria-hidden
                    className="relative ml-auto h-6 w-10 shrink-0 rounded-full bg-rose-100 transition-colors peer-checked:bg-amber-400 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-300"
                  />
                </label>
                )}
                {!editing && !refund && date && (
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-card px-3.5 py-2.5 shadow-soft">
                    <span className="font-cute text-sm text-ink-soft">🔁 {describeDay(Number(date.slice(8)))} 반복</span>
                    <span className="ml-auto text-[11px] text-ink-soft">{repeat ? '고정지출로 등록돼요' : ''}</span>
                    <input
                      type="checkbox"
                      checked={repeat}
                      onChange={(e) => setRepeat(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className="relative h-6 w-10 shrink-0 rounded-full bg-rose-100 transition-colors peer-checked:bg-rose-400 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-rose-300"
                    />
                  </label>
                )}
                {editing?.recurringId && (
                  <p className="px-1 text-xs leading-snug text-ink-soft">
                    🔁 고정지출로 자동으로 적힌 거래예요. 여기서 고쳐도 이 거래만 바뀌어요. 다음 달 금액은 설정 → 고정지출에서 바꿔
                    주세요.
                  </p>
                )}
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
              className="press rounded-2xl bg-card px-5 py-3.5 font-cute text-rose-500 shadow-soft"
            >
              🗑 삭제
            </button>
          )}
          <button
            type="button"
            onClick={save}
            className={`press flex-1 rounded-2xl py-3.5 font-cute text-lg text-white shadow-cute ${
              refund ? 'bg-emerald-500 active:bg-emerald-600' : txType(type).button
            }`}
          >
            {editing ? '고쳤어요!' : '저장할래요!'}
          </button>
        </div>
      </div>
    </div>
  )
}
