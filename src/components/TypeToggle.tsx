import type { TxType } from '../db/types'
import { TX_TYPES } from '../lib/txType'

interface Props {
  value: TxType
  onChange: (t: TxType) => void
  /** 이름 앞에 붙일 말 (예: '고정') */
  prefix?: string
}

/** 💸 지출 / 💰 수입 / 🐷 저축 고르기 */
export function TypeToggle({ value, onChange, prefix = '' }: Props) {
  return (
    <div className="flex rounded-full bg-card p-1 shadow-soft" role="group" aria-label="종류">
      {TX_TYPES.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={value === t.id}
          onClick={() => onChange(t.id)}
          className={`press rounded-full px-3 py-1.5 font-cute text-[15px] whitespace-nowrap ${
            value === t.id ? `${t.button} text-white` : 'text-ink-soft'
          }`}
        >
          {t.icon} {prefix}
          {t.label}
        </button>
      ))}
    </div>
  )
}
