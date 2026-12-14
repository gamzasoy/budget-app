import type { Account, Category } from './types'

type NewCategory = Omit<Category, 'id'>

const expense: [string, string, string][] = [
  ['식비', '🍚', '#f97316'],
  ['카페', '☕', '#a16207'],
  ['교통', '🚌', '#0ea5e9'],
  ['쇼핑', '🛍️', '#ec4899'],
  ['생활', '🧻', '#14b8a6'],
  ['주거', '🏠', '#6366f1'],
  ['통신', '📱', '#8b5cf6'],
  ['의료', '💊', '#ef4444'],
  ['문화', '🎬', '#eab308'],
  ['경조사', '🎁', '#d946ef'],
  ['구독', '📺', '#06b6d4'],
  ['데이트', '💑', '#f43f5e'],
  ['기타', '💸', '#64748b'],
]

const income: [string, string, string][] = [
  ['월급', '💰', '#16a34a'],
  ['부수입', '💵', '#0d9488'],
  ['용돈', '🧧', '#e11d48'],
  ['기타', '📥', '#64748b'],
]

export const DEFAULT_CATEGORIES: NewCategory[] = [
  ...expense.map(([name, icon, color], i) => ({
    name, icon, color, type: 'expense' as const, order: i, hidden: false,
  })),
  ...income.map(([name, icon, color], i) => ({
    name, icon, color, type: 'income' as const, order: i, hidden: false,
  })),
  { name: '저축', icon: '🐷', color: '#16a34a', type: 'saving', order: 0, hidden: false },
]

/** 이미 쓰고 있는 사람에게 나중에 추가한 기본 카테고리 */
export const SAVING_CATEGORY = { name: '저축', icon: '🐷', color: '#16a34a' }
export const SUBSCRIPTION_CATEGORY = { name: '구독', icon: '📺', color: '#06b6d4' }
export const DATE_CATEGORY = { name: '데이트', icon: '💑', color: '#f43f5e' }

export const DEFAULT_ACCOUNTS: Omit<Account, 'id'>[] = [
  { name: '카드', order: 0 },
  { name: '현금', order: 1 },
  { name: '계좌이체', order: 2 },
]

export const COLOR_CHOICES = [
  '#f97316', '#a16207', '#0ea5e9', '#ec4899', '#14b8a6', '#6366f1',
  '#8b5cf6', '#ef4444', '#eab308', '#d946ef', '#16a34a', '#64748b',
]
