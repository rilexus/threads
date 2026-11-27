import styled from 'styled-components'

const Main = styled.main`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space(3)};
  height: 100%;
  padding: ${({ theme }) => theme.space(6)};
  text-align: center;
`

const Title = styled.h1`
  margin: 0;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: -0.01em;
`

const Subtitle = styled.p`
  margin: 0;
  max-width: 40ch;
  color: ${({ theme }) => theme.colors.textSecondary};
`

const Versions = styled.ul`
  display: flex;
  gap: ${({ theme }) => theme.space(2)};
  margin: ${({ theme }) => theme.space(4)} 0 0;
  padding: 0;
  list-style: none;
`

const Version = styled.li`
  padding: ${({ theme }) => `${theme.space(1)} ${theme.space(3)}`};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.textSecondary};
  font-family: ${({ theme }) => theme.font.mono};
  font-size: 13px;
`

export function App() {
  const { electron, chrome, node } = window.api.versions

  return (
    <Main>
      <Title>Threads</Title>
      <Subtitle>Edit src/renderer/src/App.tsx to start building your app.</Subtitle>
      <Versions aria-label="Runtime versions">
        <Version>Electron {electron}</Version>
        <Version>Chromium {chrome}</Version>
        <Version>Node {node}</Version>
      </Versions>
    </Main>
  )
}
