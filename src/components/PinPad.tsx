import { useEffect } from 'react'
import { PIN_LENGTH } from '../lib/pin'

interface Props {
  value: string
  onChange: (v: string) => void
  /** 틀렸을 때 흔들기 (바뀔 때마다 한 번) */
  shake?: number
  disabled?: boolean
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']

/** PIN 점 네 개 + 숫자 키패드. 실제 키보드 숫자도 받는다 */
export function PinPad({ value, onChange, shake = 0, disabled }: Props) {
  function press(k: string) {
    if (disabled) return
    if (k === '⌫') onChange(value.slice(0, -1))
    else if (/^\d$/.test(k) && value.length < PIN_LENGTH) onChange(value + k)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('⌫')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex w-full flex-col items-center">
      <div
        key={shake}
        className={`flex gap-4 py-2 ${shake ? 'animate-shake' : ''}`}
        role="status"
        aria-label={`${value.length}자리 입력함`}
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full transition-colors ${
              i < value.length ? 'scale-110 bg-rose-400' : 'border-2 border-rose-200 bg-card'
            }`}
          />
        ))}
      </div>
      <div className="mt-5 grid w-full max-w-72 grid-cols-3 gap-3 short:mt-3 short:gap-2">
        {KEYS.map((k, i) =>
          k === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => press(k)}
              aria-label={k === '⌫' ? '지우기' : k}
              className="press h-16 rounded-full bg-card font-cute text-2xl text-ink shadow-soft disabled:opacity-40 short:h-14"
            >
              {k}
            </button>
          ),
        )}
      </div>
    </div>
  )
}
