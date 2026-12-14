import { addMonths, currentMonth, formatMonth } from '../lib/date'

interface Props {
  month: string
  onChange: (month: string) => void
}

export function MonthNav({ month, onChange }: Props) {
  const isCurrent = month === currentMonth()
  return (
    <div className="flex items-center justify-between">
      <button
        type="button"
        aria-label="이전 달"
        className="h-10 w-10 rounded-full text-xl text-slate-500 active:bg-slate-100"
        onClick={() => onChange(addMonths(month, -1))}
      >
        ‹
      </button>
      <button
        type="button"
        className="text-lg font-bold"
        onClick={() => onChange(currentMonth())}
        title="이번 달로"
      >
        {formatMonth(month)}
        {!isCurrent && <span className="ml-2 text-xs font-medium text-blue-600">이번 달로</span>}
      </button>
      <button
        type="button"
        aria-label="다음 달"
        className="h-10 w-10 rounded-full text-xl text-slate-500 active:bg-slate-100"
        onClick={() => onChange(addMonths(month, 1))}
      >
        ›
      </button>
    </div>
  )
}
