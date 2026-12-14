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
  /** 고정지출로 자동 등록된 거래면 그 규칙 id */
  recurringId?: number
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

/** 고정지출(반복 거래) 규칙. 매달 day일에 자동으로 거래를 적는다. */
export interface Recurring {
  id: number
  type: TxType
  amount: number
  categoryId: number
  accountId: number
  memo: string
  day: number // 1~31, 짧은 달은 마지막 날
  startDate: string // 이 날짜부터 적는다 (YYYY-MM-DD)
  lastDate: string | null // 마지막으로 적은(또는 건너뛴) 날짜. 이후 것만 적는다
  paused: boolean
  createdAt: number
}

/** 즐겨찾기 거래(템플릿). amount 0이면 쓸 때마다 금액을 입력한다. */
export interface Template {
  id: number
  name: string // 비어 있으면 메모나 카테고리 이름으로 보여준다
  type: TxType
  amount: number
  categoryId: number
  accountId: number
  memo: string
  order: number
  useCount: number
  lastUsedAt: number
}
