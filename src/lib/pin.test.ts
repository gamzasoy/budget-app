import { describe, expect, it } from 'vitest'
import { checkPin, hashPin, isValidPin, lockoutMs, makeLockConfig, nextFail, shouldLock, triesLeft } from './pin'

describe('PIN', () => {
  it('맞는 PIN만 통과, PIN 자체는 저장하지 않는다', async () => {
    const c = await makeLockConfig('1234', 60)
    expect(c.hash).not.toContain('1234')
    expect(c.salt).toHaveLength(32)
    expect(await checkPin('1234', c)).toBe(true)
    expect(await checkPin('4321', c)).toBe(false)
  })
  it('같은 PIN도 소금이 다르면 다른 값', async () => {
    expect(await hashPin('0000', 'a')).not.toBe(await hashPin('0000', 'b'))
  })
  it('네 자리 숫자만', () => {
    expect(isValidPin('0123')).toBe(true)
    expect(isValidPin('123')).toBe(false)
    expect(isValidPin('12a4')).toBe(false)
    expect(isValidPin('12345')).toBe(false)
  })
  it('많이 틀리면 기다린다', () => {
    expect([1, 4, 5, 6, 7, 10].map(lockoutMs)).toEqual([0, 0, 30_000, 60_000, 300_000, 300_000])
    let s = { fails: 0, until: 0 }
    for (let i = 0; i < 5; i++) s = nextFail(s, 1000)
    expect(s).toEqual({ fails: 5, until: 31_000 })
    expect(triesLeft(3)).toBe(2)
    expect(triesLeft(9)).toBe(0)
  })
  it('떠나 있던 시간으로 잠글지 정한다', () => {
    expect(shouldLock(null, 10_000, 0)).toBe(false)
    expect(shouldLock(0, 59_000, 60)).toBe(false)
    expect(shouldLock(0, 60_000, 60)).toBe(true)
    expect(shouldLock(5, 5, 0)).toBe(true)
  })
})
