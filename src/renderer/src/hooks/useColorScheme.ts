import { useEffect, useState } from 'react'

const query = '(prefers-color-scheme: dark)'

/** Tracks the operating system's light or dark appearance. */
export function useColorScheme(): 'light' | 'dark' {
  const [isDark, setIsDark] = useState(() => window.matchMedia(query).matches)

  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = (event: MediaQueryListEvent) => setIsDark(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  return isDark ? 'dark' : 'light'
}
