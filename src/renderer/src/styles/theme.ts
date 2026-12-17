export interface Theme {
  colors: {
    background: string
    surface: string
    /**
     * The side columns' background. On macOS it's clear, so the window's
     * translucent sidebar material shows through.
     */
    sidebar: string
    text: string
    textSecondary: string
    border: string
    accent: string
    /** Text on an `accent` background. */
    onAccent: string
    /** For destructive actions, such as deleting. */
    danger: string
    /** Text on a `danger` background. */
    onDanger: string
  }
  font: {
    family: string
    mono: string
  }
  radius: string
  space: (multiplier: number) => string
}

// macOS gives the window a translucent sidebar material. See src/main/index.ts.
export const translucentSidebars = window.api.platform === 'darwin'

const base = {
  font: {
    family:
      "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
  },
  radius: '10px',
  space: (multiplier: number) => `${multiplier * 4}px`
}

// Text colors meet WCAG AA contrast (4.5:1) against their backgrounds.
export const lightTheme: Theme = {
  ...base,
  colors: {
    background: '#ffffff',
    surface: '#f5f5f7',
    sidebar: translucentSidebars ? 'transparent' : '#f5f5f7',
    text: '#1d1d1f',
    textSecondary: '#5f5f66',
    border: '#d2d2d7',
    accent: '#0060df',
    onAccent: '#ffffff',
    // 5.8:1 with onDanger.
    danger: '#c5221f',
    onDanger: '#ffffff'
  }
}

export const darkTheme: Theme = {
  ...base,
  colors: {
    background: '#1c1c1e',
    surface: '#2c2c2e',
    sidebar: translucentSidebars ? 'transparent' : '#2c2c2e',
    text: '#f5f5f7',
    textSecondary: '#aeaeb2',
    border: '#3a3a3c',
    accent: '#4c9dff',
    onAccent: '#0b0b0d',
    // 6.97:1 with onDanger.
    danger: '#ff6961',
    onDanger: '#0b0b0d'
  }
}
