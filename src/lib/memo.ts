import type { Transaction, TxType } from '../db/types'

/** 지난 거래에서 모은 메모 하나 */
export interface MemoEntry {
  type: TxType
  memo: string
  count: number
  lastDate: string
  /** 이 메모와 가장 많이 쓴 카테고리 */
  categoryId: number
  /** 2번 이상 쓴 금액 중 가장 많이 쓴 것, 없으면 0 */
  amount: number
}

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const FINALS = [
  '',
  'ㄱ',
  'ㄲ',
  'ㄳ',
  'ㄴ',
  'ㄵ',
  'ㄶ',
  'ㄷ',
  'ㄹ',
  'ㄺ',
  'ㄻ',
  'ㄼ',
  'ㄽ',
  'ㄾ',
  'ㄿ',
  'ㅀ',
  'ㅁ',
  'ㅂ',
  'ㅄ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
]
const HANGUL_START = 0xac00
const HANGUL_END = 0xd7a3

/** 공백 정리 + 영문 소문자 */
export function normalizeMemo(s: string): string {
  return s.trim().replace(/\s+/g, ' ').toLowerCase()
}

function syllable(ch: string): { initial: string; base: string; final: string } | null {
  const code = ch.charCodeAt(0)
  if (code < HANGUL_START || code > HANGUL_END) return null
  const offset = code - HANGUL_START
  const finalIdx = offset % 28
  return {
    initial: INITIALS[Math.floor(offset / 588)],
    base: String.fromCharCode(code - finalIdx),
    final: FINALS[finalIdx],
  }
}

/**
 * 입력한 글자 q가 메모 글자 m과 맞는지.
 * - 같은 글자
 * - 초성만 친 경우: ㄱ ↔ 김
 * - 마지막 글자를 아직 조합 중인 경우: "캎"(카+ㅍ) ↔ "카" 다음 글자가 ㅍ으로 시작
 */
function charMatches(q: string, m: string, next: string | undefined, isLast: boolean): boolean {
  if (q === m) return true
  const ms = syllable(m)
  if (!ms) return false
  if (INITIALS.includes(q)) return ms.initial === q
  if (!isLast) return false
  const qs = syllable(q)
  if (!qs || !qs.final) return false
  if (ms.base === qs.base && ms.final === '') {
    const ns = next ? syllable(next) : null
    return !!ns && ns.initial === qs.final
  }
  return false
}

/** 메모 안에서 검색어가 처음 맞는 위치. 없으면 -1 */
export function findMatch(memo: string, query: string): number {
  const m = [...normalizeMemo(memo)]
  const q = [...normalizeMemo(query)]
  if (q.length === 0) return 0
  for (let start = 0; start + q.length <= m.length; start++) {
    let ok = true
    for (let i = 0; i < q.length; i++) {
      if (!charMatches(q[i], m[start + i], m[start + i + 1], i === q.length - 1)) {
        ok = false
        break
      }
    }
    if (ok) return start
  }
  return -1
}

function mostCommon<T>(items: T[]): { value: T; count: number } {
  const counts = new Map<T, number>()
  let best = { value: items[0], count: 0 }
  for (const it of items) {
    const c = (counts.get(it) ?? 0) + 1
    counts.set(it, c)
    if (c > best.count) best = { value: it, count: c }
  }
  return best
}

/** 거래 목록에서 메모 모음을 만든다 (종류·메모가 같으면 한 묶음) */
export function buildMemoIndex(txs: Transaction[]): MemoEntry[] {
  const groups = new Map<string, Transaction[]>()
  for (const t of txs) {
    // 환급 메모는 지출 메모 추천에 섞지 않는다
    if (t.refund) continue
    const norm = normalizeMemo(t.memo)
    if (!norm) continue
    const k = `${t.type}|${norm}`
    const g = groups.get(k)
    if (g) g.push(t)
    else groups.set(k, [t])
  }
  const out: MemoEntry[] = []
  for (const items of groups.values()) {
    // 최신 순 → 동률일 때 최근 것이 이기도록
    items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
    const latest = items[0]
    const amt = mostCommon(items.map((t) => t.amount))
    out.push({
      type: latest.type,
      memo: latest.memo.trim().replace(/\s+/g, ' '),
      count: items.length,
      lastDate: latest.date,
      categoryId: mostCommon(items.map((t) => t.categoryId)).value,
      amount: amt.count >= 2 ? amt.value : 0,
    })
  }
  return out
}

/**
 * 입력 중인 메모에 맞는 추천.
 * 검색어가 비어 있으면 고른 카테고리에서 자주 쓴 메모.
 * 순서: 같은 카테고리 → 앞부분이 맞음 → 많이 씀 → 최근.
 * 이미 똑같이 입력한 메모는 뺀다.
 */
export function matchMemos(
  index: MemoEntry[],
  query: string,
  opts: { type: TxType; categoryId?: number; limit?: number },
): MemoEntry[] {
  const q = normalizeMemo(query)
  const scored: { e: MemoEntry; pos: number; sameCat: boolean }[] = []
  for (const e of index) {
    if (e.type !== opts.type) continue
    if (q && normalizeMemo(e.memo) === q) continue
    const sameCat = opts.categoryId !== undefined && e.categoryId === opts.categoryId
    if (!q) {
      if (opts.categoryId !== undefined && !sameCat) continue
      scored.push({ e, pos: 0, sameCat })
      continue
    }
    const pos = findMatch(e.memo, q)
    if (pos >= 0) scored.push({ e, pos, sameCat })
  }
  return scored
    .sort(
      (a, b) =>
        Number(b.sameCat) - Number(a.sameCat) ||
        Number(a.pos !== 0) - Number(b.pos !== 0) ||
        b.e.count - a.e.count ||
        (a.e.lastDate < b.e.lastDate ? 1 : a.e.lastDate > b.e.lastDate ? -1 : 0),
    )
    .slice(0, opts.limit ?? 5)
    .map((s) => s.e)
}
