import { useState } from 'react'
import { checkPin, loadLock, makeLockConfig, PIN_LENGTH, saveLock } from '../lib/pin'
import { CloseButton, Modal } from './Modal'
import { PinPad } from './PinPad'

type Mode = 'set' | 'change' | 'off'

interface Props {
  mode: Mode
  onClose: () => void
  onDone: (message: string) => void
}

/** PIN 만들기 / 바꾸기 / 끄기. 바꾸거나 끌 때는 지금 PIN을 먼저 확인한다 */
export function PinSetup({ mode, onClose, onDone }: Props) {
  const current = loadLock()
  const [step, setStep] = useState<'current' | 'new' | 'confirm'>(mode === 'set' ? 'new' : 'current')
  const [pin, setPin] = useState('')
  const [first, setFirst] = useState('')
  const [shake, setShake] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const fail = (msg: string) => {
    setError(msg)
    setShake((s) => s + 1)
    setPin('')
  }

  async function onChange(v: string) {
    setPin(v)
    setError('')
    if (v.length < PIN_LENGTH) return
    setBusy(true)
    try {
      if (step === 'current') {
        if (!current || !(await checkPin(v, current))) return fail('지금 PIN이 달라요')
        if (mode === 'off') {
          saveLock(null)
          onDone('🔓 앱 잠금을 껐어요')
          return
        }
        setStep('new')
        setPin('')
      } else if (step === 'new') {
        setFirst(v)
        setStep('confirm')
        setPin('')
      } else {
        if (v !== first) {
          setStep('new')
          setFirst('')
          return fail('두 번 누른 PIN이 달라요. 처음부터 다시 눌러 주세요')
        }
        saveLock(await makeLockConfig(v, current?.delay ?? 60))
        onDone(mode === 'set' ? '🔒 앱 잠금을 켰어요' : '🔒 PIN을 바꿨어요')
      }
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'set' ? '🔒 PIN 만들기' : mode === 'change' ? '🔑 PIN 바꾸기' : '🔓 잠금 끄기'
  const prompt =
    step === 'current'
      ? '지금 PIN을 눌러 주세요'
      : step === 'new'
        ? '새 PIN 네 자리를 눌러 주세요'
        : '한 번 더 눌러 주세요'

  return (
    <Modal label={title} onClose={onClose}>
      <div className="flex items-center justify-between gap-2 px-4 pt-2.5">
        <h2 className="font-cute text-xl">{title}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="flex flex-col items-center overflow-y-auto px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p className="font-cute">{prompt}</p>
        <p className={`mb-2 min-h-5 text-center text-xs ${error ? 'text-rose-500' : 'text-ink-soft'}`}>
          {error || (step === 'new' && mode === 'set' ? '잊으면 되찾을 수 없어요. 꼭 기억해 두세요!' : '')}
        </p>
        <PinPad value={pin} onChange={onChange} shake={shake} disabled={busy} />
      </div>
    </Modal>
  )
}
