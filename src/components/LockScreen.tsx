import { useEffect, useState } from 'react'
import { checkPin, loadFails, nextFail, PIN_LENGTH, saveFails, triesLeft, type LockConfig } from '../lib/pin'
import { PinPad } from './PinPad'

interface Props {
  config: LockConfig
  onUnlock: () => void
}

/** 잠금 화면. 이게 떠 있는 동안 앱 내용은 그리지 않는다 */
export function LockScreen({ config, onUnlock }: Props) {
  const [pin, setPin] = useState('')
  const [shake, setShake] = useState(0)
  const [fails, setFails] = useState(loadFails)
  const [now, setNow] = useState(() => Date.now())
  const [checking, setChecking] = useState(false)
  const [forgot, setForgot] = useState(false)

  const waitSec = Math.ceil(Math.max(0, fails.until - now) / 1000)

  // 기다리는 동안 1초마다 다시 그린다
  useEffect(() => {
    if (waitSec <= 0) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [waitSec])

  async function onChange(v: string) {
    setPin(v)
    if (v.length < PIN_LENGTH) return
    setChecking(true)
    const ok = await checkPin(v, config)
    setChecking(false)
    if (ok) {
      saveFails({ fails: 0, until: 0 })
      onUnlock()
      return
    }
    const next = nextFail(fails, Date.now())
    saveFails(next)
    setFails(next)
    setNow(Date.now())
    setShake((s) => s + 1)
    setPin('')
  }

  const message =
    waitSec > 0
      ? `너무 많이 틀렸어요. ${waitSec}초 뒤에 다시 해 주세요`
      : fails.fails > 0
        ? `PIN이 달라요${triesLeft(fails.fails) > 0 ? ` (${triesLeft(fails.fails)}번 남았어요)` : ''}`
        : 'PIN을 눌러 주세요'

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-cream px-6 pt-[env(safe-area-inset-top)] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <p className="text-6xl short:text-5xl" aria-hidden>
        {waitSec > 0 ? '🐖' : '🐷'}
      </p>
      <h1 className="mt-2 font-cute text-2xl">🔒 가계부 잠금</h1>
      <p className={`mt-1 mb-4 font-cute text-sm ${fails.fails > 0 ? 'text-rose-500' : 'text-ink-soft'}`}>{message}</p>
      <PinPad value={pin} onChange={onChange} shake={shake} disabled={checking || waitSec > 0} />
      <button type="button" onClick={() => setForgot(true)} className="press mt-6 font-cute text-sm text-ink-soft">
        PIN을 잊었어요
      </button>
      {forgot && <ForgotSheet onClose={() => setForgot(false)} />}
    </div>
  )
}

/** PIN을 잊으면 되찾을 방법이 없어서, 모든 데이터를 지우고 새로 시작하는 것만 가능 */
function ForgotSheet({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('')
  const ready = text.trim() === '초기화'

  async function reset() {
    if (!ready) return
    const { db } = await import('../db/db')
    db.close()
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('budget-app')
      req.onsuccess = req.onerror = req.onblocked = () => resolve()
    })
    Object.keys(localStorage)
      .filter((k) => k.startsWith('budget-app:'))
      .forEach((k) => localStorage.removeItem(k))
    location.reload()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim/40 wide:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="PIN을 잊었을 때"
        className="animate-pop w-full max-w-md space-y-3 rounded-t-[32px] bg-cream p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] wide:rounded-[32px]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-cute text-xl">🥲 PIN을 잊으셨나요?</h2>
        <p className="text-sm leading-relaxed text-ink-soft">
          데이터가 이 폰에만 있어서 PIN을 되찾을 방법이 없어요.{' '}
          <b className="text-rose-500">모든 가계부 데이터를 지우고</b> 처음부터 시작할 수만 있어요. 백업 파일이 있다면
          지운 뒤 설정에서 복원할 수 있어요.
        </p>
        <label className="block">
          <span className="font-cute text-sm">정말 지우려면 "초기화"라고 적어 주세요</span>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="초기화"
            className="mt-1 w-full rounded-2xl bg-card px-4 py-3 shadow-soft outline-none placeholder:text-ink-soft/40"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="press flex-1 rounded-2xl bg-card py-3 font-cute shadow-soft"
          >
            다시 해볼게요
          </button>
          <button
            type="button"
            onClick={reset}
            disabled={!ready}
            className="press flex-1 rounded-2xl bg-rose-500 py-3 font-cute text-white shadow-cute disabled:opacity-40"
          >
            모두 지우기
          </button>
        </div>
      </div>
    </div>
  )
}
