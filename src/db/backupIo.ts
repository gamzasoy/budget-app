import { BACKUP_APP, BACKUP_VERSION, backupFileName, validateBackup, type BackupFile } from '../lib/backup'
import { csvFileName, toCsv, transactionRows } from '../lib/csv'
import { shareOrDownload } from '../lib/share'
import { db, setMeta } from './db'
import type { Transaction } from './types'

export const LAST_BACKUP_KEY = 'lastBackupAt'

export async function buildBackup(): Promise<BackupFile> {
  return db.transaction('r', [db.categories, db.accounts, db.transactions, db.budgets, db.recurrings, db.templates], async () => ({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    categories: await db.categories.toArray(),
    accounts: await db.accounts.toArray(),
    transactions: await db.transactions.toArray(),
    budgets: await db.budgets.toArray(),
    recurrings: await db.recurrings.toArray(),
    templates: await db.templates.toArray(),
  }))
}

/** 백업 파일을 내보낸다 (공유 시트 또는 다운로드) */
export async function exportBackup(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const data = await buildBackup()
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const result = await shareOrDownload(blob, backupFileName())
  if (result !== 'cancelled') await setMeta(LAST_BACKUP_KEY, Date.now())
  return result
}

/** 거래를 엑셀용 CSV로 내보낸다 */
export async function exportCsv(txs: Transaction[]): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const [categories, accounts] = await Promise.all([db.categories.toArray(), db.accounts.toArray()])
  const rows = transactionRows(
    txs,
    new Map(categories.map((c) => [c.id, c])),
    new Map(accounts.map((a) => [a.id, a])),
  )
  const blob = new Blob([toCsv(rows)], { type: 'text/csv' })
  return shareOrDownload(blob, csvFileName(txs))
}

/** 백업 파일로 모든 데이터를 덮어쓴다. 거래 건수를 돌려준다. */
export async function importBackup(file: File): Promise<number> {
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('JSON 파일을 읽을 수 없어요.')
  }
  const data = validateBackup(parsed)
  await db.transaction('rw', [db.categories, db.accounts, db.transactions, db.budgets, db.recurrings, db.templates], async () => {
    await Promise.all([
      db.categories.clear(),
      db.accounts.clear(),
      db.transactions.clear(),
      db.budgets.clear(),
      db.recurrings.clear(),
      db.templates.clear(),
    ])
    await db.categories.bulkAdd(data.categories)
    await db.accounts.bulkAdd(data.accounts)
    await db.transactions.bulkAdd(data.transactions)
    await db.budgets.bulkAdd(data.budgets)
    await db.recurrings.bulkAdd(data.recurrings)
    await db.templates.bulkAdd(data.templates)
  })
  return data.transactions.length
}
