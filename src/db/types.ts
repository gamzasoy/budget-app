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

/** 월 예산. fromMonth부터 다음 설정 전까지 계속 적용된다. categoryId 0은 전체 예산 */
export interface Budget {
  id: number
  categoryId: number
  fromMonth: string // YYYY-MM
  amount: number // 0이면 예산 없음
}
