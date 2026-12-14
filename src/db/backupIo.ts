import { BACKUP_APP, BACKUP_VERSION, backupFileName, validateBackup, type BackupFile } from '../lib/backup'
import { db, setMeta } from './db'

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

/**
 * 백업 파일을 내보낸다. 휴대폰에서는 공유 시트(파일 앱, 카톡 나에게 보내기 등)를
 * 우선 쓰고, 안 되면 다운로드한다.
 */
export async function exportBackup(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const data = await buildBackup()
  const name = backupFileName()
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const file = new File([blob], name, { type: 'application/json' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      await setMeta(LAST_BACKUP_KEY, Date.now())
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
      // 공유가 실패하면 다운로드로 넘어간다.
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  await setMeta(LAST_BACKUP_KEY, Date.now())
  return 'downloaded'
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
