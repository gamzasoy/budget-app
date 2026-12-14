export type TxType = 'expense' | 'income'

export interface Transaction {
  id: number
  date: string // YYYY-MM-DD
  amount: number // 원 단위 양의 정수
  type: TxType
  categoryId: number
  accountId: number
  memo: string
  createdAt: number
}

export interface Category {
  id: number
  name: string
  type: TxType
  icon: string
  color: string
  order: number
  hidden: boolean
}

export interface Account {
  id: number
  name: string
  order: number
}

export interface Meta {
  key: string
  value: unknown
}
