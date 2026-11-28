import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from 'styled-components'
import { App } from './App'
import { I18nProvider } from './i18n'
import { useColorScheme } from './hooks/useColorScheme'
import { GlobalStyle } from './styles/GlobalStyle'
import { darkTheme, lightTheme } from './styles/theme'

function Root() {
  const scheme = useColorScheme()

  return (
    <ThemeProvider theme={scheme === 'dark' ? darkTheme : lightTheme}>
      <GlobalStyle />
      <I18nProvider>
        <App />
      </I18nProvider>
    </ThemeProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>
)
