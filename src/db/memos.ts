import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths, monthOf, today } from '../lib/date'
import { buildMemoIndex, type MemoEntry } from '../lib/memo'
import { db } from './db'

/** 최근 1년 거래의 메모 모음 */
export function useMemoIndex(): MemoEntry[] {
  return (
    useLiveQuery(async () => {
      const from = `${addMonths(monthOf(today()), -11)}-01`
      return buildMemoIndex(await db.transactions.where('date').aboveOrEqual(from).toArray())
    }) ?? []
  )
}
