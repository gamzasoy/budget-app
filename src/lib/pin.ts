/**
 * 앱 잠금(PIN). 이 기기 안에서만 쓰는 가벼운 잠금이에요.
 * PIN은 그대로 저장하지 않고 PBKDF2로 바꾼 값만 저장한다.
 */

export const PIN_LENGTH = 4
export const LOCK_KEY = 'budget-app:lock'
const FAIL_KEY = 'budget-app:lockFails'
const ITERATIONS = 100_000

/** 앱을 떠났다가 돌아올 때 몇 초 지나면 잠글지 */
export const LOCK_DELAYS = [
  { sec: 0, label: '바로' },
  { sec: 60, label: '1분 뒤' },
  { sec: 300, label: '5분 뒤' },
] as const

export interface LockConfig {
  salt: string
  hash: string
  delay: number // 초
}

export interface FailState {
  fails: number
  until: number // 이 시각(ms)까지 입력 막힘
}

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function hashPin(pin: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: ITERATIONS },
    key,
    256,
  )
  return toHex(bits)
}

export async function makeLockConfig(pin: string, delay: number): Promise<LockConfig> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer)
  return { salt, hash: await hashPin(pin, salt), delay }
}

export async function checkPin(pin: string, config: LockConfig): Promise<boolean> {
  return (await hashPin(pin, config.salt)) === config.hash
}

export const isValidPin = (pin: string): boolean => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)

/** 틀린 횟수에 따라 기다릴 시간(ms): 5번째부터 30초, 6번째 1분, 그 뒤로 5분 */
export function lockoutMs(fails: number): number {
  if (fails < 5) return 0
  if (fails === 5) return 30_000
  if (fails === 6) return 60_000
  return 300_000
}

/** 틀렸을 때 다음 상태 */
export function nextFail(state: FailState, now: number): FailState {
  const fails = state.fails + 1
  return { fails, until: now + lockoutMs(fails) }
}

/** 남은 기회 (다음 대기까지) */
export const triesLeft = (fails: number): number => Math.max(0, 5 - fails)

/** 이만큼 지나서 돌아왔으면 잠근다 */
export const shouldLock = (hiddenAt: number | null, now: number, delaySec: number): boolean =>
  hiddenAt !== null && now - hiddenAt >= delaySec * 1000

// ---- 저장 (localStorage: 백업 파일에는 들어가지 않는다) ----

export function loadLock(): LockConfig | null {
  try {
    const v = JSON.parse(localStorage.getItem(LOCK_KEY) ?? 'null')
    return v && typeof v.salt === 'string' && typeof v.hash === 'string' ? { delay: 60, ...v } : null
  } catch {
    return null
  }
}

export function saveLock(config: LockConfig | null): void {
  if (config) localStorage.setItem(LOCK_KEY, JSON.stringify(config))
  else localStorage.removeItem(LOCK_KEY)
  localStorage.removeItem(FAIL_KEY)
}

export function loadFails(): FailState {
  try {
    const v = JSON.parse(localStorage.getItem(FAIL_KEY) ?? 'null')
    return v && Number.isFinite(v.fails) && Number.isFinite(v.until) ? v : { fails: 0, until: 0 }
  } catch {
    return { fails: 0, until: 0 }
  }
}

export function saveFails(state: FailState): void {
  if (state.fails === 0) localStorage.removeItem(FAIL_KEY)
  else localStorage.setItem(FAIL_KEY, JSON.stringify(state))
}
