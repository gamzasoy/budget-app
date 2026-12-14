import { useSyncExternalStore } from 'react'

export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'budget-app:theme'
const COLORS = { light: '#fff7f2', dark: '#1d181b' }

const media = () => window.matchMedia?.('(prefers-color-scheme: dark)')

export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  return pref === 'system' ? (systemDark ? 'dark' : 'light') : pref
}

const listeners = new Set<() => void>()

/** <html>에 dark 클래스를 붙이고 상단바 색을 맞춘다 */
export function applyTheme(): void {
  const theme = resolveTheme(getThemePref(), media()?.matches ?? false)
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme])
  listeners.forEach((l) => l())
}

export function setThemePref(pref: ThemePref): void {
  if (pref === 'system') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, pref)
  applyTheme()
}

/** 앱 시작 때 한 번: 시스템 설정이 바뀌면 따라간다 */
export function initTheme(): void {
  applyTheme()
  media()?.addEventListener?.('change', applyTheme)
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** 지금 다크 모드인지 (차트 색 고를 때) */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, () => document.documentElement.classList.contains('dark'))
}

export function useThemePref(): ThemePref {
  return useSyncExternalStore(subscribe, getThemePref)
}
