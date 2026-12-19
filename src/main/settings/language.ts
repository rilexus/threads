import { app } from 'electron'
import {
  getMessages,
  isLanguage,
  resolveLanguage,
  type Language,
  type LanguageState,
  type Messages
} from '../../shared/i18n'
import { getSetting, setSetting } from '../db'

const SETTING_KEY = 'language'

/** The language the person chose, or null to follow the system. */
function getLanguageSetting(): Language | null {
  const value = getSetting(SETTING_KEY)
  return isLanguage(value) ? value : null
}

/** Returns the language setting and the language the app uses. */
export function getLanguageState(): LanguageState {
  const setting = getLanguageSetting()
  return { setting, language: setting ?? resolveLanguage(app.getPreferredSystemLanguages()) }
}

/** Saves the language setting. Null follows the system language. */
export function setLanguageSetting(setting: Language | null): LanguageState {
  setSetting(SETTING_KEY, setting)
  return getLanguageState()
}

/** The main process's messages in the app's current language. */
export function t(): Messages {
  return getMessages(getLanguageState().language)
}
