import type { AppState } from '../types'

export const STORAGE_KEY = 'jadrian_app_state_v1'
export const CURRENT_STATE_VERSION = 1

export function loadAppState(): AppState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AppState>
    if (
      !parsed ||
      parsed.version !== CURRENT_STATE_VERSION ||
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.subjects) ||
      !parsed.integrations
    ) {
      return null
    }
    return parsed as AppState
  } catch {
    return null
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearStoredAppState(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore
  }
}

export function parseImportedStateJson(jsonText: string): AppState | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<AppState>
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.subjects) ||
      !parsed.dayConfigs ||
      !parsed.integrations
    ) {
      return null
    }
    return {
      ...(parsed as AppState),
      version: CURRENT_STATE_VERSION,
    }
  } catch {
    return null
  }
}
