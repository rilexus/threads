import type { Language } from './languages'

/**
 * Plural forms of a phrase, by `Intl.PluralRules` category. English and German
 * use `one` and `other`. Russian also uses `few` (2–4) and `many` (5–20).
 */
export interface PluralForms {
  one: string
  few?: string
  many?: string
  other: string
}

const rules = new Map<Language, Intl.PluralRules>()

/** Picks the form of a phrase that matches `count` in `language`. */
export function plural(language: Language, count: number, forms: PluralForms): string {
  let rule = rules.get(language)
  if (!rule) {
    rule = new Intl.PluralRules(language)
    rules.set(language, rule)
  }
  const category = rule.select(count) as keyof PluralForms
  return forms[category] ?? forms.other
}
