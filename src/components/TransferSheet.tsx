import { useState } from 'react'
import { transfer } from '../db/accounts'
import { accountIcon, isTracked, type AccountSummary } from '../lib/accounts'
import { formatNumber, formatWon, parseAmount } from '../lib/money'
import { CloseButton, Modal } from './Modal'

interface Props {
  summaries: AccountSummary[]
  initialFrom?: number
  onClose: () => void
  onToast: (message: string) => void
}

/** 결제수단끼리 돈 옮기기 (ATM 출금, 카드값 납부, 충전 등). 지출·수입으로 치지 않는다 */
export function TransferSheet({ summaries, initialFrom, onClose, onToast }: Props) {
  const tracked = summaries.filter((s) => isTracked(s.account))
  const [fromId, setFromId] = useState(initialFrom ?? tracked[0]?.account.id)
  const [toId, setToId] = useState(
    summaries.find((s) => s.account.id !== (initialFrom ?? tracked[0]?.account.id))?.account.id,
  )
  const [amount, setAmount] = useState(0)
  const [error, setError] = useState('')

  const from = summaries.find((s) => s.account.id === fromId)
  const to = summaries.find((s) => s.account.id === toId)

  async function save() {
    if (!from || !to) return setError('어디서 어디로 옮길지 골라 주세요.')
    if (from.account.id === to.account.id) return setError('서로 다른 결제수단을 골라 주세요.')
    if (amount <= 0) return setError('금액을 입력해 주세요.')
    if (!isTracked(from.account) && !isTracked(to.account)) {
      return setError('둘 다 잔액 관리를 안 해서 바뀌는 게 없어요.')
    }
    await transfer(from.account.id, to.account.id, amount)
    onToast(`🔄 ${from.account.name} → ${to.account.name} ${formatWon(amount)} 옮겼어요`)
    onClose()
  }

  const preview = (s: AccountSummary | undefined, delta: number) =>
    s && s.balance !== null ? `${formatNumber(s.balance)} → ${formatNumber(s.balance + delta)}` : '잔액 관리 안 함'

  const pick = (label: string, value: number | undefined, onPick: (id: number) => void) => (
    <div>
      <p className="mb-1.5 px-1 font-cute text-sm text-ink-soft">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {summaries.map(({ account: a }) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={value === a.id}
            onClick={() => {
              onPick(a.id)
              setError('')
            }}
            className={`press rounded-full px-3 py-1.5 font-cute text-sm ${
              value === a.id ? 'bg-ink text-white' : 'bg-white text-ink-soft shadow-soft'
            }`}
          >
            {accountIcon(a.name)} {a.name}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <Modal label="돈 옮기기" onClose={onClose}>
      <div className="flex items-center justify-between gap-2 px-4 pt-2.5">
        <h2 className="font-cute text-xl">🔄 돈 옮기기</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="space-y-3 overflow-y-auto px-4 pt-3 pb-3">
        <p className="text-xs leading-relaxed text-ink-soft">
          ATM 출금, 카드값 납부, 페이 충전처럼 내 돈끼리 옮길 때 써요. 지출이나 수입으로 치지 않고 잔액만 바뀌어요.
        </p>
        {pick('어디서', fromId, setFromId)}
        {pick('어디로', toId, setToId)}
        <label className="flex items-baseline gap-1 rounded-3xl bg-white px-4 py-3 shadow-soft focus-within:ring-2 focus-within:ring-sky-200">
          <span className="shrink-0 font-cute text-sm text-ink-soft">얼마나?</span>
          <input
            inputMode="numeric"
            autoComplete="off"
            aria-label="옮길 금액"
            placeholder="0"
            value={amount ? formatNumber(amount) : ''}
            onChange={(e) => {
              setAmount(parseAmount(e.target.value))
              setError('')
            }}
            className="w-full min-w-0 bg-transparent text-right font-cute text-2xl tabular-nums outline-none placeholder:text-sky-200"
          />
          <span className="font-cute text-ink-soft">원</span>
        </label>
        {from && to && from.account.id !== to.account.id && (
          <ul className="space-y-1 rounded-2xl bg-white/70 p-3 text-xs text-ink-soft">
            <li className="flex justify-between gap-2">
              <span>
                {accountIcon(from.account.name)} {from.account.name}
              </span>
              <span className="tabular-nums">{preview(from, -amount)}</span>
            </li>
            <li className="flex justify-between gap-2">
              <span>
                {accountIcon(to.account.name)} {to.account.name}
              </span>
              <span className="tabular-nums">{preview(to, amount)}</span>
            </li>
          </ul>
        )}
        {error && <p className="px-1 font-cute text-sm text-rose-500">🐷 {error}</p>}
      </div>
      <div className="px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={save}
          className="press w-full rounded-2xl bg-sky-400 py-3.5 font-cute text-lg text-white shadow-cute"
        >
          옮길래요!
        </button>
      </div>
    </Modal>
  )
}
