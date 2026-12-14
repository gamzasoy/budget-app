import type { Account, Category, Transaction, TxType } from '../db/types'
import { addMonths, monthOf, monthRange } from './date'

export type Preset = 'thisMonth' | 'lastMonth' | 'last3' | 'thisYear' | 'all' | 'custom'

export const PRESETS: { id: Preset; label: string }[] = [
  { id: 'thisMonth', label: '이번 달' },
  { id: 'lastMonth', label: '지난달' },
  { id: 'last3', label: '최근 3개월' },
  { id: 'thisYear', label: '올해' },
  { id: 'all', label: '전체' },
  { id: 'custom', label: '직접 선택' },
]

export const ALL_FROM = '0000-01-01'
export const ALL_TO = '9999-12-31'

/** 프리셋의 [시작일, 종료일] (양 끝 포함). custom은 null */
export function presetRange(preset: Preset, todayKey: string): [string, string] | null {
  const month = monthOf(todayKey)
  switch (preset) {
    case 'thisMonth':
      return monthRange(month)
    case 'lastMonth':
      return monthRange(addMonths(month, -1))
    case 'last3':
      // 이번 달 포함 3개월
      return [monthRange(addMonths(month, -2))[0], monthRange(month)[1]]
    case 'thisYear':
      return [`${todayKey.slice(0, 4)}-01-01`, `${todayKey.slice(0, 4)}-12-31`]
    case 'all':
      return [ALL_FROM, ALL_TO]
    case 'custom':
      return null
  }
}

/** 시작일이 종료일보다 늦으면 바꿔 준다. 비어 있으면 끝없이 */
export function normalizeRange(from: string, to: string): [string, string] {
  const f = from || ALL_FROM
  const t = to || ALL_TO
  return f <= t ? [f, t] : [t, f]
}

export interface Filter {
  query: string
  type: TxType | 'all'
  categoryIds: Set<number>
}

/** 검색어는 메모, 카테고리 이름, 결제수단 이름(환급이면 '환급'도)에서 찾는다. 띄어쓰기로 나눈 단어가 모두 있어야 한다. */
export function filterTransactions(
  txs: Transaction[],
  f: Filter,
  catMap: Map<number, Category>,
  accMap: Map<number, Account>,
): Transaction[] {
  const words = f.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return txs.filter((t) => {
    if (f.type !== 'all' && t.type !== f.type) return false
    if (f.categoryIds.size > 0 && !f.categoryIds.has(t.categoryId)) return false
    if (words.length === 0) return true
    const hay = [t.memo, catMap.get(t.categoryId)?.name ?? '', accMap.get(t.accountId)?.name ?? '', t.refund ? '환급' : '']
      .join(' ')
      .toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

export type Sort = 'date' | 'amount'

export function sortTransactions(txs: Transaction[], sort: Sort): Transaction[] {
  const out = [...txs]
  if (sort === 'amount') out.sort((a, b) => b.amount - a.amount || (a.date < b.date ? 1 : -1))
  else out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
  return out
}
