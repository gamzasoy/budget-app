import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useRangeTransactions } from '../db/hooks'
import type { TxType } from '../db/types'
import { formatCompact } from '../lib/calendar'
import { formatMonth, monthRange, today } from '../lib/date'
import { formatWon } from '../lib/money'
import { useIsDark } from '../lib/theme'
import { txType } from '../lib/txType'
import { averageOf, compareToPrevious, lastMonths, monthlyTotals, type Comparison } from '../lib/trend'

const MONTHS = 6

// 고른 달은 진하게, 나머지는 연하게. 대비가 3:1에 못 미치는 연한 막대는 아래 표로 보완한다.
// 다크 모드는 어두운 카드(#2a2327) 기준으로 따로 고른 색 (밝은 막대가 고른 달)
const COLORS: Record<'light' | 'dark', Record<TxType, { strong: string; light: string }>> = {
  light: {
    expense: { strong: '#be123c', light: '#fb7185' },
    income: { strong: '#0369a1', light: '#38bdf8' },
    saving: { strong: '#047857', light: '#34d399' },
  },
  dark: {
    expense: { strong: '#f95e83', light: '#b13556' },
    income: { strong: '#1da8d9', light: '#00729a' },
    saving: { strong: '#00b78b', light: '#007658' },
  },
}
const INK = { light: '#4a3b3b', dark: '#f6eaee' }
const INK_SOFT = { light: '#8c7a7a', dark: '#b8a4ab' }
const CURSOR = { light: '#fff1f2', dark: '#3a2f34' }

interface Props {
  month: string
  type: TxType
  onMonthChange: (m: string) => void
}

function comparisonText(c: Comparison, type: TxType): string | null {
  if (c.previous === 0) return null
  const base = c.sameDay ? `지난달 같은 기간(1~${c.sameDay}일)보다` : '지난달보다'
  const diff = c.current - c.previous
  if (diff === 0) return `${base} 똑같아요 🙂`
  if (type === 'saving') {
    return diff > 0 ? `${base} ${formatWon(diff)} 더 모았어요 🐷` : `${base} ${formatWon(-diff)} 덜 모았어요`
  }
  if (type === 'expense') {
    return diff < 0 ? `${base} ${formatWon(-diff)} 덜 썼어요 👏` : `${base} ${formatWon(diff)} 더 썼어요 💦`
  }
  return diff > 0 ? `${base} ${formatWon(diff)} 더 들어왔어요 🎉` : `${base} ${formatWon(-diff)} 덜 들어왔어요`
}

interface TipProps {
  active?: boolean
  payload?: { payload: { month: string; value: number } }[]
}

function TrendTooltip({ active, payload }: TipProps) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <div className="rounded-2xl border border-rose-100 bg-card px-3 py-2 font-cute text-sm shadow-cute">
      <p className="text-xs text-ink-soft">{formatMonth(row.month)}</p>
      <p className="tabular-nums text-ink">{formatWon(row.value)}</p>
    </div>
  )
}

export function TrendCard({ month, type, onMonthChange }: Props) {
  const months = lastMonths(month, MONTHS)
  const [from] = monthRange(months[0])
  const [, to] = monthRange(month)
  const txs = useRangeTransactions(from, to)

  const rows = monthlyTotals(txs, months)
  const data = rows.map((r) => ({
    month: r.month,
    label: `${Number(r.month.slice(5))}월`,
    value: r[type],
  }))
  const selectedIndex = data.length - 1
  const avg = averageOf(rows, type)
  const mode = useIsDark() ? 'dark' : 'light'
  const color = COLORS[mode][type]
  const label = txType(type).label
  const comparison = comparisonText(compareToPrevious(txs, month, type, today()), type)
  const hasAny = data.some((d) => d.value > 0)

  return (
    <section className="rounded-[28px] bg-card p-4 shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-cute text-lg">📈 최근 6개월 {label}</h2>
          {comparison && <p className="mt-0.5 font-cute text-xs text-ink-soft">{comparison}</p>}
        </div>
        {avg > 0 && (
          <span className="shrink-0 rounded-full bg-cream px-2.5 py-1 font-cute text-xs text-ink-soft">
            평균 {formatCompact(avg)}
          </span>
        )}
      </div>

      {hasAny ? (
        <div className="mt-2 h-48 short:h-44 wide:h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 22, right: 4, left: 4, bottom: 0 }} barCategoryGap="24%">
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: INK_SOFT[mode], fontSize: 12, fontFamily: 'Jua' }}
              />
              <YAxis hide domain={[0, 'auto']} />
              <Tooltip cursor={{ fill: CURSOR[mode], radius: 12 }} content={<TrendTooltip />} />
              {avg > 0 && <ReferenceLine y={avg} stroke={INK_SOFT[mode]} strokeDasharray="4 4" strokeWidth={1.5} />}
              <Bar
                dataKey="value"
                radius={[8, 8, 4, 4]}
                maxBarSize={44}
                isAnimationActive={false}
                cursor="pointer"
                onClick={(_, index) => onMonthChange(data[index].month)}
              >
                {data.map((d, i) => (
                  <Cell key={d.month} fill={i === selectedIndex ? color.strong : color.light} />
                ))}
                {/* 숫자는 고른 달에만 붙인다 */}
                <LabelList
                  dataKey="value"
                  content={(p) => {
                    if (p.index !== selectedIndex || !p.value) return null
                    const x = Number(p.x) + Number(p.width) / 2
                    return (
                      <text
                        x={x}
                        y={Number(p.y) - 6}
                        textAnchor="middle"
                        fontSize={12}
                        fontFamily="Jua"
                        fill={INK[mode]}
                      >
                        {formatCompact(Number(p.value))}
                      </text>
                    )
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="py-10 text-center font-cute text-sm text-ink-soft">🐷 6개월 동안 {label} 기록이 없어요</p>
      )}

      {hasAny && (
        <details className="group mt-2">
          <summary className="press cursor-pointer list-none text-center font-cute text-xs text-rose-400">
            📋 월별로 자세히 보기 <span className="inline-block transition-transform group-open:rotate-180">▾</span>
          </summary>
          <table className="mt-2 w-full text-sm tabular-nums">
            <thead>
              <tr className="font-cute text-xs text-ink-soft">
                <th className="py-1 text-left font-normal">월</th>
                <th className="py-1 text-right font-normal">지출</th>
                <th className="py-1 text-right font-normal">수입</th>
                <th className="py-1 text-right font-normal">저축</th>
                <th className="py-1 text-right font-normal">남은 돈</th>
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => {
                const bal = r.income - r.expense - r.saving
                return (
                  <tr key={r.month} className={`border-t border-rose-50 ${r.month === month ? 'font-semibold' : ''}`}>
                    <td className="py-1.5 font-cute">{formatMonth(r.month).replace(/^\d+년 /, '')}</td>
                    <td className="py-1.5 text-right">{formatCompact(r.expense)}</td>
                    <td className="py-1.5 text-right text-sky-600">{formatCompact(r.income)}</td>
                    <td className="py-1.5 text-right text-emerald-600">{formatCompact(r.saving)}</td>
                    <td className={`py-1.5 text-right ${bal < 0 ? 'text-rose-500' : ''}`}>
                      {bal < 0 ? '-' : ''}
                      {formatCompact(Math.abs(bal))}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </details>
      )}
    </section>
  )
}
