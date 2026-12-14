import type { TxType } from '../db/types'

/** 거래 종류별 이름·아이콘·색 (화면에서 같이 쓴다) */
export const TX_TYPES: {
  id: TxType
  label: string
  icon: string
  /** 금액 앞에 붙는 부호 */
  sign: string
  text: string
  button: string
}[] = [
  { id: 'expense', label: '지출', icon: '💸', sign: '-', text: 'text-ink', button: 'bg-rose-400 active:bg-rose-500' },
  { id: 'income', label: '수입', icon: '💰', sign: '+', text: 'text-sky-500', button: 'bg-sky-400 active:bg-sky-500' },
  {
    id: 'saving',
    label: '저축',
    icon: '🐷',
    sign: '',
    text: 'text-emerald-600',
    button: 'bg-emerald-500 active:bg-emerald-600',
  },
]

export const txType = (id: TxType) => TX_TYPES.find((t) => t.id === id)!
