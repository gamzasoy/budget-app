import { describe, expect, it } from 'vitest'
import { formatSigned, formatWon, MAX_AMOUNT, parseAmount } from './money'

describe('parseAmount', () => {
  it('숫자만 뽑아 정수로 만든다', () => {
    expect(parseAmount('12,345')).toBe(12345)
    expect(parseAmount('1,000원')).toBe(1000)
    expect(parseAmount('00450')).toBe(450)
  })
  it('비어 있으면 0', () => {
    expect(parseAmount('')).toBe(0)
    expect(parseAmount('abc')).toBe(0)
    expect(parseAmount('0')).toBe(0)
  })
  it('상한을 넘지 않는다', () => {
    expect(parseAmount('99999999999999999')).toBe(MAX_AMOUNT)
  })
})

describe('format', () => {
  it('천 단위 쉼표와 원', () => {
    expect(formatWon(1234567)).toBe('1,234,567원')
    expect(formatWon(0)).toBe('0원')
  })
  it('부호', () => {
    expect(formatSigned(5000, 'expense')).toBe('-5,000')
    expect(formatSigned(5000, 'income')).toBe('+5,000')
  })
})
