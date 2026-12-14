import Dexie, { type EntityTable, type Transaction as DexieTransaction } from 'dexie'
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, SAVING_CATEGORY, SUBSCRIPTION_CATEGORY, DATE_CATEGORY } from './defaults'
import type { Account, Budget, Category, Meta, Recurring, Template, Transaction } from './types'

export const db = new Dexie('budget-app') as Dexie & {
  transactions: EntityTable<Transaction, 'id'>
  categories: EntityTable<Category, 'id'>
  accounts: EntityTable<Account, 'id'>
  meta: EntityTable<Meta, 'key'>
  budgets: EntityTable<Budget, 'id'>
  recurrings: EntityTable<Recurring, 'id'>
  templates: EntityTable<Template, 'id'>
}

db.version(1).stores({
  transactions: '++id, date, type, categoryId, accountId',
  categories: '++id, type, order',
  accounts: '++id, order',
  meta: 'key',
})

// v2: 월 예산
db.version(2).stores({
  budgets: '++id, categoryId, fromMonth, [categoryId+fromMonth]',
})

// v3: 고정지출
db.version(3).stores({
  recurrings: '++id, categoryId, accountId',
})

// v4: 즐겨찾기 거래
db.version(4).stores({
  templates: '++id, order, categoryId, accountId',
})

/** 지출 카테고리를 '기타' 앞에 넣는다. 같은 이름의 지출 카테고리가 이미 있으면 아무것도 하지 않는다. */
async function addExpenseCategoryBeforeEtc(
  tx: DexieTransaction,
  cat: { name: string; icon: string; color: string },
): Promise<void> {
  const cats = tx.table<Category, number>('categories')
  const expense = (await cats.where('type').equals('expense').toArray()).sort((a, b) => a.order - b.order)
  if (expense.some((c) => c.name === cat.name)) return
  const etc = expense.find((c) => c.name === '기타')
  const order = etc ? etc.order : (expense.at(-1)?.order ?? -1) + 1
  for (const c of expense) if (c.order >= order) await cats.update(c.id, { order: c.order + 1 })
  await cats.add({ ...cat, type: 'expense', order, hidden: false } as Category)
}

// v5: 이미 쓰던 사람에게도 '저축' 지출 카테고리를 '기타' 앞에 넣는다 (이름이 같은 게 있으면 그대로)
db.version(5)
  .stores({})
  .upgrade(async (tx) => {
    const cats = tx.table<Category, number>('categories')
    const expense = (await cats.where('type').equals('expense').toArray()).sort((a, b) => a.order - b.order)
    if (expense.some((c) => c.name === SAVING_CATEGORY.name)) return
    const etc = expense.find((c) => c.name === '기타')
    const order = etc ? etc.order : (expense.at(-1)?.order ?? -1) + 1
    for (const c of expense) if (c.order >= order) await cats.update(c.id, { order: c.order + 1 })
    await cats.add({ ...SAVING_CATEGORY, type: 'expense', order, hidden: false } as Category)
  })

// v6: 저축을 지출에서 따로 뺀다. v5에서 넣은(또는 직접 만든) 지출 '저축' 카테고리와
// 그 카테고리를 쓰는 거래·고정지출·즐겨찾기를 모두 '저축' 종류로 바꾼다.
db.version(6)
  .stores({})
  .upgrade(async (tx) => {
    const cats = tx.table<Category, number>('categories')
    const targets = await cats
      .where('type')
      .equals('expense')
      .filter((c) => c.name === SAVING_CATEGORY.name)
      .toArray()
    if (targets.length === 0) return
    const ids = targets.map((c) => c.id)
    for (const [i, c] of targets.entries()) await cats.update(c.id, { type: 'saving', order: i })
    for (const name of ['transactions', 'recurrings', 'templates']) {
      await tx
        .table(name)
        .where('categoryId')
        .anyOf(ids)
        .modify((row: { type: string }) => {
          row.type = 'saving'
        })
    }
  })

// v7: 이미 쓰던 사람에게도 '구독' 지출 카테고리를 '기타' 앞에 넣는다 (이름이 같은 게 있으면 그대로)
db.version(7)
  .stores({})
  .upgrade((tx) => addExpenseCategoryBeforeEtc(tx, SUBSCRIPTION_CATEGORY))

// v8: 이미 쓰던 사람에게도 '데이트' 지출 카테고리를 '기타' 앞에 넣는다 (이름이 같은 게 있으면 그대로)
db.version(8)
  .stores({})
  .upgrade((tx) => addExpenseCategoryBeforeEtc(tx, DATE_CATEGORY))

// 처음 DB가 만들어질 때 기본 카테고리/결제수단을 넣는다.
db.on('populate', async (tx) => {
  await tx.table('categories').bulkAdd(DEFAULT_CATEGORIES)
  await tx.table('accounts').bulkAdd(DEFAULT_ACCOUNTS)
})

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key)
  return row?.value as T | undefined
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value })
}

/** 브라우저가 저장소를 임의로 지우지 않도록 요청한다. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}
