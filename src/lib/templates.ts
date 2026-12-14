import type { Category, Template, Transaction, TxType } from '../db/types'

/** 거래를 채울 때 쓰는 값 */
export interface Preset {
  type: TxType
  amount: number // 0이면 금액은 비워 둔다
  categoryId: number
  accountId: number
  memo: string
}

export interface Suggestion extends Preset {
  count: number
  lastDate: string
}

const keyOf = (p: Pick<Preset, 'type' | 'categoryId' | 'memo'>) => `${p.type}|${p.categoryId}|${p.memo.trim()}`

/**
 * 최근 거래에서 "자주 쓴 거래"를 찾는다.
 * 같은 종류·카테고리·메모를 한 묶음으로 보고, 2번 이상 쓴 것만.
 * 금액은 2번 이상 나온 금액 중 가장 많이 쓴 것, 없으면 0(그때그때 입력).
 * 결제수단은 가장 최근 것. 이미 즐겨찾기에 있는 묶음은 뺀다.
 */
export function suggestFrequent(
  txs: Transaction[],
  templates: Pick<Template, 'type' | 'categoryId' | 'memo'>[],
  limit = 6,
): Suggestion[] {
  const pinned = new Set(templates.map(keyOf))
  const groups = new Map<string, Transaction[]>()
  for (const t of txs) {
    if (t.recurringId !== undefined) continue // 고정지출로 자동 적힌 건 제외
    const k = keyOf(t)
    if (pinned.has(k)) continue
    const g = groups.get(k)
    if (g) g.push(t)
    else groups.set(k, [t])
  }

  const out: Suggestion[] = []
  for (const items of groups.values()) {
    if (items.length < 2) continue
    items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
    const latest = items[0]

    const amountCount = new Map<number, number>()
    for (const t of items) amountCount.set(t.amount, (amountCount.get(t.amount) ?? 0) + 1)
    let amount = 0
    let best = 1
    for (const [a, c] of amountCount) {
      if (c > best || (c === best && c >= 2 && a === latest.amount)) {
        amount = a
        best = c
      }
    }

    out.push({
      type: latest.type,
      categoryId: latest.categoryId,
      accountId: latest.accountId,
      memo: latest.memo.trim(),
      amount,
      count: items.length,
      lastDate: latest.date,
    })
  }
  return out
    .sort((a, b) => b.count - a.count || (a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : 0))
    .slice(0, limit)
}

/** 칩에 보여줄 이름 */
export function presetLabel(p: Partial<Pick<Template, 'name'>> & Pick<Preset, 'memo' | 'categoryId'>, catMap: Map<number, Category>): string {
  return p.name?.trim() || p.memo.trim() || catMap.get(p.categoryId)?.name || '거래'
}
