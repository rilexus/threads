import { BrowserWindow, nativeTheme } from 'electron'
import { Appearance, isAppearance } from '../../shared/appearance'
import { getSetting, setSetting } from '../db'

const SETTING_KEY = 'appearance'

/** The window background for each theme, to match the renderer's. */
const backgroundColor = { light: '#ffffff', dark: '#1c1c1e' }

/** Returns the saved appearance, or `system` when none is saved. */
export function getAppearance(): Appearance {
  const value = getSetting(SETTING_KEY)
  return isAppearance(value) ? value : Appearance.System
}

/**
 * On macOS the window is clear, so its sidebar material shows behind the
 * renderer's translucent side columns.
 */
export const translucentWindow = process.platform === 'darwin'

/** The window background for the current appearance. */
export function getBackgroundColor(): string {
  if (translucentWindow) return '#00000000'
  return nativeTheme.shouldUseDarkColors ? backgroundColor.dark : backgroundColor.light
}

/**
 * Applies an appearance to the app. The renderer's `prefers-color-scheme`
 * follows `nativeTheme.themeSource`, so its theme updates on its own.
 */
function applyAppearance(appearance: Appearance): void {
  nativeTheme.themeSource = appearance
  for (const window of BrowserWindow.getAllWindows()) {
    window.setBackgroundColor(getBackgroundColor())
  }
}

/** Applies the saved appearance. Call once, before opening a window. */
export function applySavedAppearance(): void {
  applyAppearance(getAppearance())
}

/** Saves and applies an appearance. `system` removes the saved value. */
export function setAppearance(appearance: Appearance): Appearance {
  setSetting(SETTING_KEY, appearance === Appearance.System ? null : appearance)
  applyAppearance(appearance)
  return appearance
}
