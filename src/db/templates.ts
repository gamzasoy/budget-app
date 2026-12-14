import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths, monthOf, today } from '../lib/date'
import { suggestFrequent, type Preset, type Suggestion } from '../lib/templates'
import { budgetAlert, snapshotSpending } from './budgets'
import { db } from './db'
import type { Template } from './types'

export type TemplateInput = Pick<Template, 'name' | 'type' | 'amount' | 'categoryId' | 'accountId' | 'memo'>

export function useTemplates(): Template[] | undefined {
  return useLiveQuery(() => db.templates.orderBy('order').toArray())
}

/** 최근 3개월 거래에서 뽑은 "자주 쓴 거래" */
export function useSuggestions(limit = 6): Suggestion[] {
  return (
    useLiveQuery(async () => {
      const from = `${addMonths(monthOf(today()), -2)}-01`
      const [txs, templates] = await Promise.all([
        db.transactions.where('date').aboveOrEqual(from).toArray(),
        db.templates.toArray(),
      ])
      // 환급은 즐겨찾기로 다시 적는 거래가 아니라서 뺀다
      return suggestFrequent(
        txs.filter((t) => !t.refund),
        templates,
        limit,
      )
    }, [limit]) ?? []
  )
}

export async function addTemplate(input: TemplateInput): Promise<number> {
  const last = await db.templates.orderBy('order').last()
  return db.templates.add({ ...input, order: (last?.order ?? -1) + 1, useCount: 0, lastUsedAt: 0 })
}

/** 이미 같은 종류·카테고리·메모의 즐겨찾기가 있으면 그걸 고친다 */
export async function pinPreset(p: Preset, name = ''): Promise<number> {
  const same = await db.templates
    .filter((t) => t.type === p.type && t.categoryId === p.categoryId && t.memo.trim() === p.memo.trim())
    .first()
  if (same) {
    await db.templates.update(same.id, { amount: p.amount, accountId: p.accountId })
    return same.id
  }
  return addTemplate({ name, ...p, memo: p.memo.trim() })
}

export async function updateTemplate(id: number, input: TemplateInput): Promise<void> {
  await db.templates.update(id, input)
}

export async function deleteTemplate(id: number): Promise<void> {
  await db.templates.delete(id)
}

/** 순서 바꾸기: index의 것과 index+delta의 것을 바꾸고 0..n으로 다시 매긴다 */
export async function moveTemplate(list: Template[], index: number, delta: number): Promise<void> {
  const j = index + delta
  if (j < 0 || j >= list.length) return
  const next = [...list]
  ;[next[index], next[j]] = [next[j], next[index]]
  await db.transaction('rw', db.templates, () =>
    Promise.all(next.map((t, i) => db.templates.update(t.id, { order: i }))),
  )
}

export async function markUsed(id: number): Promise<void> {
  const t = await db.templates.get(id)
  if (t) await db.templates.update(id, { useCount: t.useCount + 1, lastUsedAt: Date.now() })
}

/**
 * 즐겨찾기로 오늘 날짜 거래를 바로 적는다. 금액이 있는 즐겨찾기만.
 * 적은 거래 id와, 예산 경계를 넘었으면 알림 문구를 돌려준다.
 */
export async function quickAdd(t: Template, todayKey = today()): Promise<{ id: number; alert: string | null }> {
  const month = monthOf(todayKey)
  const before = t.type === 'expense' ? await snapshotSpending(month) : null
  const id = await db.transactions.add({
    date: todayKey,
    amount: t.amount,
    type: t.type,
    categoryId: t.categoryId,
    accountId: t.accountId,
    memo: t.memo,
    createdAt: Date.now(),
  })
  await markUsed(t.id)
  const cat = await db.categories.get(t.categoryId)
  const alert = before && cat ? await budgetAlert(month, before, t.categoryId, cat.name) : null
  return { id, alert }
}

export async function undoQuickAdd(txId: number, templateId: number): Promise<void> {
  await db.transaction('rw', db.transactions, db.templates, async () => {
    await db.transactions.delete(txId)
    const t = await db.templates.get(templateId)
    if (t && t.useCount > 0) await db.templates.update(templateId, { useCount: t.useCount - 1 })
  })
}
