import { addMonths, currentMonth, formatMonth } from '../lib/date'

interface Props {
  month: string
  onChange: (month: string) => void
}

export function MonthNav({ month, onChange }: Props) {
  const isCurrent = month === currentMonth()
  const arrow = 'press flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg text-rose-400 shadow-soft'
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" aria-label="이전 달" className={arrow} onClick={() => onChange(addMonths(month, -1))}>
        ◀
      </button>
      <button
        type="button"
        className="press flex flex-col items-center"
        onClick={() => onChange(currentMonth())}
        title="이번 달로"
      >
        <span className="font-cute text-xl">{formatMonth(month)}</span>
        {!isCurrent && <span className="font-cute text-[11px] text-rose-400">이번 달로 돌아가기</span>}
      </button>
      <button type="button" aria-label="다음 달" className={arrow} onClick={() => onChange(addMonths(month, 1))}>
        ▶
      </button>
    </div>
  )
}
