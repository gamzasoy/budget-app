import type { BudgetLevel } from '../lib/budget'

const BAR_COLOR: Record<BudgetLevel, string> = {
  ok: 'bg-emerald-400',
  warn: 'bg-amber-400',
  over: 'bg-rose-400',
}

interface Props {
  ratio: number
  level: BudgetLevel
  /** 이 달에서 지난 날의 비율. 0~1 사이일 때만 표시 */
  timeRatio?: number
  thick?: boolean
}

/** 예산 진행률 바. 오늘 위치에 작은 표시를 붙인다. */
export function BudgetBar({ ratio, level, timeRatio, thick }: Props) {
  const showPace = timeRatio !== undefined && timeRatio > 0 && timeRatio < 1
  return (
    <div
      className={`relative w-full rounded-full bg-rose-50 ${thick ? 'h-4' : 'h-2.5'}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${BAR_COLOR[level]}`}
        style={{ width: `${Math.min(Math.max(ratio * 100, ratio > 0 ? 4 : 0), 100)}%` }}
      />
      {showPace && (
        <div
          className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-ink/40"
          style={{ left: `${timeRatio * 100}%` }}
          title="오늘"
        />
      )}
    </div>
  )
}
