import { createGlobalStyle } from 'styled-components'
import { translucentSidebars } from './theme'

export const GlobalStyle = createGlobalStyle`
  *, *::before, *::after {
    box-sizing: border-box;
  }

  html, body, #root {
    height: 100%;
    margin: 0;
  }

  body {
    /* Clear on macOS, so the side columns show the window's material. The
       columns between them paint their own background. */
    background: ${({ theme }) => (translucentSidebars ? 'transparent' : theme.colors.background)};
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.font.family};
    font-size: 15px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition: none !important;
      animation: none !important;
    }
  }
`
