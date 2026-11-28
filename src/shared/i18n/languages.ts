/** The languages the app is available in. */
export const Language = {
  English: 'en',
  German: 'de',
  Russian: 'ru'
} as const

export type Language = (typeof Language)[keyof typeof Language]

export const languages: readonly Language[] = Object.values(Language)

/** Each language's name in that language, for the language picker. */
export const languageNames: Record<Language, string> = {
  [Language.English]: 'English',
  [Language.German]: 'Deutsch',
  [Language.Russian]: 'Русский'
}

export function isLanguage(value: unknown): value is Language {
  return languages.includes(value as Language)
}

/**
 * Picks the first supported language from a list of preferred locales, such
 * as `["de-AT", "en-US"]`, matching on the language part. Falls back to
 * English.
 */
export function resolveLanguage(preferred: readonly string[]): Language {
  for (const locale of preferred) {
    const code = locale.toLowerCase().split(/[-_]/)[0]
    if (isLanguage(code)) return code
  }
  return Language.English
}
