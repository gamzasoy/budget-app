import type { Account, Category, Transaction } from '../db/types'
import { netAmount } from './summary'
import { txType } from './txType'

export const CSV_HEADER = ['날짜', '구분', '카테고리', '메모', '지출', '수입', '저축', '결제수단', '고정지출']

/**
 * 셀 하나를 CSV 규칙대로 감싼다.
 * 엑셀이 수식으로 읽지 않도록 =, +, -, @ 로 시작하는 글자는 앞에 '를 붙인다.
 */
export function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  let s = value
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** 엑셀에서 한글이 깨지지 않게 BOM을 붙이고, 줄바꿈은 CRLF */
export function toCsv(rows: (string | number)[][]): string {
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

/** 거래를 날짜 오래된 순으로 CSV 행으로. 지출·수입·저축은 칸을 나눠 엑셀에서 바로 합계를 낼 수 있게 */
export function transactionRows(
  txs: Transaction[],
  catMap: Map<number, Category>,
  accMap: Map<number, Account>,
): (string | number)[][] {
  const sorted = [...txs].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt))
  return [
    CSV_HEADER,
    ...sorted.map((t) => [
      t.date,
      t.refund ? '환급' : txType(t.type).label,
      catMap.get(t.categoryId)?.name ?? '',
      t.memo,
      // 환급은 지출 칸에 음수로 넣어 엑셀 합계가 순지출이 되게
      t.type === 'expense' ? netAmount(t) : '',
      t.type === 'income' ? t.amount : '',
      t.type === 'saving' ? t.amount : '',
      accMap.get(t.accountId)?.name ?? '',
      t.recurringId !== undefined ? 'O' : '',
    ]),
  ]
}

/** budget-20261201-20261231.csv (실제 거래가 있는 첫날~마지막 날) */
export function csvFileName(txs: Transaction[]): string {
  const dates = txs.map((t) => t.date).sort()
  const d = (s: string | undefined) => (s ?? '').replace(/-/g, '')
  if (dates.length === 0) return 'budget.csv'
  const first = d(dates[0])
  const last = d(dates[dates.length - 1])
  return first === last ? `budget-${first}.csv` : `budget-${first}-${last}.csv`
}
