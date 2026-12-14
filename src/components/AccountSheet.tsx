import { useState } from 'react'
import { setBalance, stopTracking } from '../db/accounts'
import { accountIcon, isTracked, type AccountSummary } from '../lib/accounts'
import { formatDayFull, formatMonth } from '../lib/date'
import { formatNumber, formatWon, parseAmount } from '../lib/money'
import { CloseButton, Modal } from './Modal'

interface Props {
  summary: AccountSummary
  month: string
  onClose: () => void
  onTransfer: () => void
  onToast: (message: string) => void
}

/** 결제수단 하나: 잔액, 그 달 사용액, 잔액 맞추기 */
export function AccountSheet({ summary, month, onClose, onTransfer, onToast }: Props) {
  const { account: a, balance, expense, income, count } = summary
  const tracked = isTracked(a)
  const [editing, setEditing] = useState(!tracked)
  const [amount, setAmount] = useState(tracked ? Math.abs(balance ?? 0) : 0)
  const [minus, setMinus] = useState(tracked && (balance ?? 0) < 0)
  const [touched, setTouched] = useState(false)

  async function save() {
    const value = minus ? -amount : amount
    await setBalance(a.id, value)
    onToast(`${accountIcon(a.name)} ${a.name} 잔액을 ${formatWon(value)}으로 맞췄어요`)
    setEditing(false)
  }

  async function stop() {
    if (!confirm(`'${a.name}' 잔액 관리를 끌까요?\n거래 내역은 그대로 남아요.`)) return
    await stopTracking(a.id)
    onClose()
  }

  return (
    <Modal label={`${a.name} 잔액`} onClose={onClose}>
      <div className="flex items-center justify-between gap-2 px-4 pt-2.5">
        <h2 className="flex items-center gap-2 font-cute text-xl">
          <span className="text-2xl">{accountIcon(a.name)}</span>
          {a.name}
        </h2>
        <CloseButton onClick={onClose} />
      </div>

      <div className="space-y-3 overflow-y-auto px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {tracked && !editing && (
          <section className="rounded-3xl bg-gradient-to-br from-emerald-50 to-sky-50 p-4 shadow-soft">
            <p className="font-cute text-sm text-emerald-700">지금 잔액</p>
            <p className={`font-cute text-3xl tabular-nums ${(balance ?? 0) < 0 ? 'text-rose-500' : ''}`}>
              {formatWon(balance ?? 0)}
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              {formatDayFull(a.baseDate!)}에 맞춘 잔액에서 그 뒤에 적은 거래로 계산했어요. 맞춘 날보다 앞 날짜로 적은
              거래는 이미 들어 있다고 봐요.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="press rounded-2xl bg-white py-2.5 font-cute text-emerald-700 shadow-soft"
              >
                ✏️ 잔액 맞추기
              </button>
              <button
                type="button"
                onClick={onTransfer}
                className="press rounded-2xl bg-white py-2.5 font-cute text-sky-600 shadow-soft"
              >
                🔄 옮기기
              </button>
            </div>
          </section>
        )}

        {editing && (
          <section className="space-y-2 rounded-3xl bg-white p-4 shadow-soft">
            <p className="font-cute">{tracked ? '실제 잔액이 얼마인가요?' : '지금 실제 잔액을 알려주세요'}</p>
            <p className="text-xs leading-relaxed text-ink-soft">
              {tracked
                ? '은행 앱이나 지갑에 있는 금액을 넣으면 그 금액부터 다시 계산해요.'
                : '넣은 금액부터 이 결제수단으로 적는 수입은 더하고 지출은 빼서 잔액을 보여줘요. 통장이나 현금에 쓰면 좋아요.'}
            </p>
            <div className="flex items-baseline gap-1 rounded-2xl bg-cream px-3 py-2 focus-within:ring-2 focus-within:ring-emerald-200">
              <button
                type="button"
                aria-pressed={minus}
                onClick={() => setMinus((m) => !m)}
                className={`press shrink-0 self-center rounded-full px-2 py-0.5 font-cute text-xs ${
                  minus ? 'bg-rose-400 text-white' : 'bg-white text-ink-soft'
                }`}
              >
                마이너스
              </button>
              <input
                inputMode="numeric"
                autoComplete="off"
                aria-label="잔액"
                autoFocus
                placeholder="0"
                value={amount || touched ? formatNumber(amount) : ''}
                onChange={(e) => {
                  setAmount(parseAmount(e.target.value))
                  setTouched(e.target.value !== '')
                }}
                className={`w-full min-w-0 bg-transparent text-right font-cute text-2xl tabular-nums outline-none placeholder:text-emerald-200 ${
                  minus ? 'text-rose-500' : ''
                }`}
              />
              <span className="font-cute text-ink-soft">원</span>
            </div>
            <div className="flex gap-2">
              {tracked && (
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="press rounded-2xl bg-cream px-4 py-3 font-cute text-ink-soft"
                >
                  취소
                </button>
              )}
              <button
                type="button"
                onClick={save}
                className="press flex-1 rounded-2xl bg-emerald-500 py-3 font-cute text-white shadow-soft"
              >
                {tracked ? '이 금액으로 맞추기' : '잔액 관리 시작'}
              </button>
            </div>
          </section>
        )}

        <section className="rounded-3xl bg-white p-4 shadow-soft">
          <p className="font-cute text-sm text-ink-soft">
            {formatMonth(month)}에 이걸로 적은 거래 {count}건
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-2xl bg-rose-50 p-2.5">
              <p className="text-xs text-ink-soft">💸 나간 돈</p>
              <p className="font-cute tabular-nums">{formatWon(expense)}</p>
            </div>
            <div className="rounded-2xl bg-sky-50 p-2.5">
              <p className="text-xs text-ink-soft">💰 들어온 돈</p>
              <p className="font-cute tabular-nums text-sky-600">{formatWon(income)}</p>
            </div>
          </div>
        </section>

        {tracked && (
          <button type="button" onClick={stop} className="press w-full py-1 font-cute text-sm text-ink-soft">
            잔액 관리 끄기
          </button>
        )}
      </div>
    </Modal>
  )
}
