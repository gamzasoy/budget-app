import { useEffect, useState } from 'react'
import { useAccounts, useCategories } from '../db/hooks'
import { addRecurring, deleteRecurring, runRecurring, setPaused, updateRecurring } from '../db/recurring'
import type { Recurring, TxType } from '../db/types'
import { formatDayFull, monthOf, today } from '../lib/date'
import { formatNumber, parseAmount } from '../lib/money'
import { MemoSuggestions } from './MemoSuggestions'
import { dateInMonth, describeDay, nextDate, skipPast } from '../lib/recurring'

interface Props {
  editing?: Recurring
  onClose: () => void
  onToast: (message: string) => void
}

export function RecurringEditor({ editing, onClose, onToast }: Props) {
  const categories = useCategories()
  const accounts = useAccounts()
  const todayKey = today()

  const [type, setType] = useState<TxType>(editing?.type ?? 'expense')
  const [amount, setAmount] = useState(editing?.amount ?? 0)
  const [memo, setMemo] = useState(editing?.memo ?? '')
  const [categoryId, setCategoryId] = useState<number | undefined>(editing?.categoryId)
  const [accountId, setAccountId] = useState<number | undefined>(editing?.accountId)
  const [day, setDay] = useState(editing?.day ?? Number(todayKey.slice(8)))
  const [includeThisMonth, setIncludeThisMonth] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [memoOpen, setMemoOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const cats = (categories ?? []).filter((c) => c.type === type && (!c.hidden || c.id === editing?.categoryId))
  const selectedCat = cats.find((c) => c.id === categoryId)
  const selectedAcc = accounts?.find((a) => a.id === accountId) ?? accounts?.[0]

  // 이번 달 그 날짜가 이미 지났으면 "이번 달 것도 적을까요?"를 묻는다
  const thisMonthDate = dateInMonth(monthOf(todayKey), day)
  const passedThisMonth = !editing && thisMonthDate < todayKey
  // 저장할 때와 같은 규칙으로 다음 날짜를 미리 보여준다 (수정은 지난 날짜를 소급하지 않음)
  const preview = nextDate(
    editing
      ? { day, startDate: editing.startDate, lastDate: skipPast(editing.lastDate, todayKey) }
      : { day, startDate: todayKey, lastDate: null },
    todayKey,
  )

  async function save() {
    if (amount <= 0) return setError('금액을 입력해 주세요.')
    if (!selectedCat) return setError('카테고리를 골라 주세요.')
    if (!selectedAcc) return setError('결제수단을 골라 주세요.')
    setBusy(true)
    const input = { type, amount, categoryId: selectedCat.id, accountId: selectedAcc.id, memo: memo.trim(), day }
    if (editing) {
      await updateRecurring(editing.id, input, todayKey)
    } else {
      await addRecurring(input, passedThisMonth && includeThisMonth ? `${monthOf(todayKey)}-01` : todayKey)
    }
    const n = await runRecurring(todayKey)
    onClose()
    if (n > 0) onToast(`🔁 고정지출 ${n}건을 바로 적었어요`)
    else if (!editing) onToast(`🔁 ${formatDayFull(preview, todayKey)}부터 자동으로 적을게요`)
  }

  async function togglePause() {
    if (!editing) return
    await setPaused(editing.id, !editing.paused, todayKey)
    const n = editing.paused ? await runRecurring(todayKey) : 0
    onClose()
    onToast(editing.paused ? `▶️ 다시 켰어요${n ? ` (오늘 것 ${n}건 적음)` : ''}` : '⏸ 잠깐 멈췄어요. 멈춘 동안은 적지 않아요')
  }

  async function remove() {
    if (!editing) return
    if (!confirm('이 고정지출을 지울까요?\n이미 적힌 거래는 그대로 남아요.')) return
    await deleteRecurring(editing.id)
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
        aria-label={editing ? '고정지출 수정' : '고정지출 추가'}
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
                onClick={() => {
                  setType(t)
                  setError('')
                }}
                className={`press rounded-full px-4 py-1.5 font-cute ${
                  type === t ? (t === 'expense' ? 'bg-rose-400 text-white' : 'bg-sky-400 text-white') : 'text-ink-soft'
                }`}
              >
                {t === 'expense' ? '💸 고정지출' : '💰 고정수입'}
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
          <div className="space-y-3">
            <div className="rounded-3xl bg-white px-4 py-3 shadow-soft">
              <input
                aria-label="이름"
                value={memo}
                maxLength={30}
                placeholder={type === 'expense' ? '이름 (예: 넷플릭스, 월세)' : '이름 (예: 월급)'}
                autoComplete="off"
                onFocus={() => setMemoOpen(true)}
                onBlur={() => setMemoOpen(false)}
                onChange={(e) => {
                  setMemo(e.target.value)
                  setMemoOpen(true)
                }}
                className="w-full bg-transparent font-cute outline-none placeholder:text-ink-soft/50"
              />
              <div className="mt-1 flex items-baseline gap-1 border-t border-dashed border-rose-100 pt-1">
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label="금액"
                  placeholder="0"
                  value={amount ? formatNumber(amount) : ''}
                  onChange={(e) => {
                    setAmount(parseAmount(e.target.value))
                    setError('')
                  }}
                  className={`w-full min-w-0 bg-transparent text-right font-cute text-3xl tabular-nums outline-none placeholder:text-rose-200 ${
                    type === 'income' ? 'text-sky-500' : 'text-ink'
                  }`}
                />
                <span className="font-cute text-lg text-ink-soft">원</span>
              </div>
            </div>
            <MemoSuggestions
              open={memoOpen}
              query={memo}
              type={type}
              categoryId={selectedCat?.id}
              showAmount={!amount}
              onPick={(e) => {
                setMemo(e.memo)
                setMemoOpen(false)
                if (!selectedCat && cats.some((c) => c.id === e.categoryId)) setCategoryId(e.categoryId)
                if (!amount && e.amount) setAmount(e.amount)
              }}
            />

            <div>
              <p className="mb-2 px-1 font-cute text-sm text-ink-soft">📅 {describeDay(day)}에 적어요</p>
              <div className="grid grid-cols-7 gap-1 rounded-3xl bg-white p-2 shadow-soft">
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={day === d}
                    aria-label={describeDay(d)}
                    onClick={() => setDay(d)}
                    className={`press h-8 rounded-xl font-cute text-xs ${
                      day === d ? 'bg-rose-400 text-white' : 'text-ink active:bg-rose-50'
                    }`}
                  >
                    {d === 31 ? '말일' : d}
                  </button>
                ))}
              </div>
              {day >= 29 && (
                <p className="mt-1 px-1 text-[11px] text-ink-soft">날짜가 없는 달에는 그 달 마지막 날에 적어요.</p>
              )}
              {passedThisMonth ? (
                <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={includeThisMonth}
                    onChange={(e) => setIncludeThisMonth(e.target.checked)}
                    className="h-4 w-4 accent-rose-400"
                  />
                  <span className="font-cute text-amber-800">
                    이번 달 것({formatDayFull(thisMonthDate, todayKey)})도 지금 적기
                  </span>
                </label>
              ) : (
                <p className="mt-1.5 px-1 font-cute text-xs text-rose-400">
                  다음 적는 날: {formatDayFull(preview, todayKey)}
                </p>
              )}
            </div>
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
            {editing && (
              <p className="px-1 text-xs leading-snug text-ink-soft">
                고친 내용은 오늘 이후에 적히는 것부터 바뀌어요. 이미 적힌 거래는 그대로예요.
              </p>
            )}
          </div>

          {error && <p className="px-1 font-cute text-sm text-rose-500">🐷 {error}</p>}
        </div>

        <div className="flex gap-2 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {editing && (
            <>
              <button
                type="button"
                onClick={remove}
                className="press rounded-2xl bg-white px-3.5 py-3.5 font-cute text-rose-500 shadow-soft"
              >
                🗑
              </button>
              <button
                type="button"
                onClick={togglePause}
                className="press rounded-2xl bg-white px-3.5 py-3.5 font-cute text-ink-soft shadow-soft"
              >
                {editing.paused ? '▶️ 다시 켜기' : '⏸ 멈추기'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className={`press flex-1 rounded-2xl py-3.5 font-cute text-lg text-white shadow-cute disabled:opacity-60 ${
              type === 'income' ? 'bg-sky-400 active:bg-sky-500' : 'bg-rose-400 active:bg-rose-500'
            }`}
          >
            {editing ? '고쳤어요!' : '등록할래요!'}
          </button>
        </div>
      </div>
    </div>
  )
}
