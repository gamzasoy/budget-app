import type { Account, Budget, Category, Recurring, Template, Transaction } from '../db/types'

export const BACKUP_APP = 'budget-app'
export const BACKUP_VERSION = 5

export interface BackupFile {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  categories: Category[]
  accounts: Account[]
  transactions: Transaction[]
  budgets: Budget[]
  recurrings: Recurring[]
  templates: Template[]
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null

const isInt = (v: unknown): v is number => Number.isInteger(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isType = (v: unknown) => v === 'income' || v === 'expense' || v === 'saving'
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTH_RE = /^\d{4}-\d{2}$/

/**
 * 백업 JSON을 검사한다. 잘못된 곳이 있으면 이유를 담은 Error를 던진다.
 * 카테고리/결제수단을 가리키지 않는 거래도 오류로 본다.
 */
export function validateBackup(data: unknown): BackupFile {
  if (!isObj(data) || data.app !== BACKUP_APP) {
    throw new Error('이 앱에서 만든 백업 파일이 아니에요.')
  }
  if (!isInt(data.version) || data.version > BACKUP_VERSION) {
    throw new Error('지원하지 않는 백업 버전이에요. 앱을 새로고침해 보세요.')
  }
  const { categories, accounts, transactions } = data
  if (!Array.isArray(categories) || !Array.isArray(accounts) || !Array.isArray(transactions)) {
    throw new Error('백업 파일 구조가 올바르지 않아요.')
  }

  categories.forEach((c, i) => {
    if (!isObj(c) || !isInt(c.id) || !isStr(c.name) || !isType(c.type) || !isStr(c.icon) || !isStr(c.color)) {
      throw new Error(`카테고리 ${i + 1}번 항목이 올바르지 않아요.`)
    }
  })
  accounts.forEach((a, i) => {
    if (!isObj(a) || !isInt(a.id) || !isStr(a.name)) {
      throw new Error(`결제수단 ${i + 1}번 항목이 올바르지 않아요.`)
    }
  })

  const catIds = new Set(categories.map((c) => c.id))
  const accIds = new Set(accounts.map((a) => a.id))
  transactions.forEach((t, i) => {
    const ok =
      isObj(t) && isInt(t.id) && isStr(t.date) && DATE_RE.test(t.date) &&
      isInt(t.amount) && t.amount > 0 && isType(t.type) &&
      isInt(t.categoryId) && catIds.has(t.categoryId) &&
      isInt(t.accountId) && accIds.has(t.accountId) &&
      (t.refund === undefined || (typeof t.refund === 'boolean' && (!t.refund || t.type === 'expense')))
    if (!ok) throw new Error(`거래 ${i + 1}번 항목이 올바르지 않아요.`)
  })

  // v1 백업에는 예산이 없다.
  const budgets = data.budgets ?? []
  if (!Array.isArray(budgets)) throw new Error('백업 파일 구조가 올바르지 않아요.')
  budgets.forEach((b, i) => {
    const ok =
      isObj(b) && isInt(b.id) && isInt(b.categoryId) && (b.categoryId === 0 || catIds.has(b.categoryId)) &&
      isStr(b.fromMonth) && MONTH_RE.test(b.fromMonth) && isInt(b.amount) && b.amount >= 0
    if (!ok) throw new Error(`예산 ${i + 1}번 항목이 올바르지 않아요.`)
  })

  // v2 이하 백업에는 고정지출이 없다.
  const recurrings = data.recurrings ?? []
  if (!Array.isArray(recurrings)) throw new Error('백업 파일 구조가 올바르지 않아요.')
  recurrings.forEach((r, i) => {
    const ok =
      isObj(r) && isInt(r.id) && isType(r.type) && isInt(r.amount) && r.amount > 0 &&
      isInt(r.categoryId) && catIds.has(r.categoryId) && isInt(r.accountId) && accIds.has(r.accountId) &&
      isInt(r.day) && r.day >= 1 && r.day <= 31 &&
      isStr(r.startDate) && DATE_RE.test(r.startDate) &&
      (r.lastDate === null || (isStr(r.lastDate) && DATE_RE.test(r.lastDate)))
    if (!ok) throw new Error(`고정지출 ${i + 1}번 항목이 올바르지 않아요.`)
  })
  const recIds = new Set(recurrings.map((r) => r.id))

  // v3 이하 백업에는 즐겨찾기가 없다.
  const templates = data.templates ?? []
  if (!Array.isArray(templates)) throw new Error('백업 파일 구조가 올바르지 않아요.')
  templates.forEach((t, i) => {
    const ok =
      isObj(t) && isInt(t.id) && isType(t.type) && isInt(t.amount) && t.amount >= 0 &&
      isInt(t.categoryId) && catIds.has(t.categoryId) && isInt(t.accountId) && accIds.has(t.accountId)
    if (!ok) throw new Error(`즐겨찾기 ${i + 1}번 항목이 올바르지 않아요.`)
  })

  return {
    app: BACKUP_APP,
    version: data.version,
    exportedAt: isStr(data.exportedAt) ? data.exportedAt : '',
    categories: categories.map((c, i) => ({
      id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color,
      order: isInt(c.order) ? c.order : i,
      hidden: c.hidden === true,
    })),
    accounts: accounts.map((a, i) => ({
      id: a.id, name: a.name, order: isInt(a.order) ? a.order : i,
      ...(isStr(a.baseDate) && DATE_RE.test(a.baseDate) && isInt(a.baseBalance)
        ? { baseBalance: a.baseBalance, baseDate: a.baseDate, baseSetAt: isInt(a.baseSetAt) ? a.baseSetAt : 0 }
        : {}),
    })),
    transactions: transactions.map((t) => ({
      id: t.id, date: t.date, amount: t.amount, type: t.type,
      categoryId: t.categoryId, accountId: t.accountId,
      memo: isStr(t.memo) ? t.memo : '',
      createdAt: isInt(t.createdAt) ? t.createdAt : 0,
      ...(isInt(t.recurringId) && recIds.has(t.recurringId) ? { recurringId: t.recurringId } : {}),
      ...(t.refund === true ? { refund: true } : {}),
    })),
    budgets: budgets.map((b) => ({ id: b.id, categoryId: b.categoryId, fromMonth: b.fromMonth, amount: b.amount })),
    recurrings: recurrings.map((r) => ({
      id: r.id, type: r.type, amount: r.amount, categoryId: r.categoryId, accountId: r.accountId,
      memo: isStr(r.memo) ? r.memo : '', day: r.day, startDate: r.startDate, lastDate: r.lastDate,
      paused: r.paused === true, createdAt: isInt(r.createdAt) ? r.createdAt : 0,
    })),
    templates: templates.map((t, i) => ({
      id: t.id, name: isStr(t.name) ? t.name : '', type: t.type, amount: t.amount,
      categoryId: t.categoryId, accountId: t.accountId, memo: isStr(t.memo) ? t.memo : '',
      order: isInt(t.order) ? t.order : i, useCount: isInt(t.useCount) ? t.useCount : 0,
      lastUsedAt: isInt(t.lastUsedAt) ? t.lastUsedAt : 0,
    })),
  }
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `budget-backup-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}.json`
}
