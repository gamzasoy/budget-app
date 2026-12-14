import { useLiveQuery } from 'dexie-react-hooks'
import { today } from '../lib/date'
import { dueDates, skipPast } from '../lib/recurring'
import { db } from './db'
import type { Recurring } from './types'

export type RecurringInput = Pick<Recurring, 'type' | 'amount' | 'categoryId' | 'accountId' | 'memo' | 'day'>

export function useRecurrings(): Recurring[] | undefined {
  return useLiveQuery(() => db.recurrings.orderBy('id').toArray())
}

/**
 * 날짜가 된 고정 거래를 적는다. 적은 건수를 돌려준다.
 * 한 IndexedDB 트랜잭션 안에서 lastDate를 다시 읽으므로 두 번 불려도 중복으로 적지 않는다.
 */
export async function runRecurring(todayKey = today()): Promise<number> {
  return db.transaction('rw', [db.recurrings, db.transactions, db.categories, db.accounts], async () => {
    const rules = await db.recurrings.toArray()
    let count = 0
    for (const r of rules) {
      if (r.paused) continue
      const dates = dueDates(r, todayKey)
      if (dates.length === 0) continue
      // 카테고리나 결제수단이 사라졌으면 적지 않고 멈춘다
      const [cat, acc] = await Promise.all([db.categories.get(r.categoryId), db.accounts.get(r.accountId)])
      if (!cat || !acc) {
        await db.recurrings.update(r.id, { paused: true })
        continue
      }
      const now = Date.now()
      await db.transactions.bulkAdd(
        dates.map((date, i) => ({
          date,
          amount: r.amount,
          type: r.type,
          categoryId: r.categoryId,
          accountId: r.accountId,
          memo: r.memo,
          createdAt: now + i,
          recurringId: r.id,
        })),
      )
      await db.recurrings.update(r.id, { lastDate: dates[dates.length - 1] })
      count += dates.length
    }
    return count
  })
}

/**
 * 새 고정 거래. includePast면 startDate 이후 지난 날짜도 바로 적는다.
 * 그 외에는 오늘부터 (오늘이 그 날이면 오늘 것 포함).
 */
export async function addRecurring(input: RecurringInput, startDate: string): Promise<number> {
  return db.recurrings.add({ ...input, startDate, lastDate: null, paused: false, createdAt: Date.now() })
}

/** 규칙 수정. 지난 날짜를 소급해서 적지 않도록 lastDate를 당긴다. */
export async function updateRecurring(id: number, input: RecurringInput, todayKey = today()): Promise<void> {
  await db.transaction('rw', db.recurrings, async () => {
    const r = await db.recurrings.get(id)
    if (!r) return
    await db.recurrings.update(id, { ...input, lastDate: skipPast(r.lastDate, todayKey) })
  })
}

export async function setPaused(id: number, paused: boolean, todayKey = today()): Promise<void> {
  await db.transaction('rw', db.recurrings, async () => {
    const r = await db.recurrings.get(id)
    if (!r) return
    // 다시 켤 때 멈춰 있던 동안의 것은 적지 않는다
    await db.recurrings.update(id, paused ? { paused } : { paused, lastDate: skipPast(r.lastDate, todayKey) })
  })
}

/** 규칙만 지운다. 이미 적힌 거래는 남는다 (🔁 표시만 빠진다). */
export async function deleteRecurring(id: number): Promise<void> {
  await db.transaction('rw', db.recurrings, db.transactions, async () => {
    await db.recurrings.delete(id)
    await db.transactions.filter((t) => t.recurringId === id).modify((t) => {
      delete t.recurringId
    })
  })
}
