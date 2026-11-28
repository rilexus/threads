/** The app's light or dark appearance. `system` follows macOS. */
export const Appearance = {
  System: 'system',
  Light: 'light',
  Dark: 'dark'
} as const

export type Appearance = (typeof Appearance)[keyof typeof Appearance]

export const appearances: readonly Appearance[] = Object.values(Appearance)

export function isAppearance(value: unknown): value is Appearance {
  return appearances.includes(value as Appearance)
}
