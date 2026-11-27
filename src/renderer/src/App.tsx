import { useEffect, useState } from "react";
import styled from "styled-components";
import type { AppInfo } from "../../shared/ipc";

const Main = styled.main`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space(3)};
  height: 100%;
  padding: ${({ theme }) => theme.space(6)};
  text-align: center;
`;

const Title = styled.h1<{ $dimmed: boolean }>`
  margin: 0;
  opacity: ${({ $dimmed }) => ($dimmed ? 0.5 : 1)};
  transition: opacity 150ms ease;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: -0.01em;
`;

const Subtitle = styled.p`
  margin: 0;
  max-width: 40ch;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Versions = styled.ul`
  display: flex;
  gap: ${({ theme }) => theme.space(2)};
  margin: ${({ theme }) => theme.space(4)} 0 0;
  padding: 0;
  list-style: none;
`;

const Version = styled.li`
  padding: ${({ theme }) => `${theme.space(1)} ${theme.space(3)}`};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.textSecondary};
  font-family: ${({ theme }) => theme.font.mono};
  font-size: 13px;
`;

const Actions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
`;

const Status = styled.p`
  margin: 0;
  min-height: 1.4em;
  max-width: 48ch;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

type OpenState =
  | { status: "idle" }
  | { status: "opening" }
  | { status: "opened" }
  | { status: "failed"; message: string };

/** IPC wraps errors as "Error invoking remote method '…': Error: <message>". */
function ipcErrorMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/^Error invoking remote method '[^']+': (?:\w*Error: )?/, "");
}

export function App() {
  const { electron, chrome, node } = window.api.versions;
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [focused, setFocused] = useState(() => document.hasFocus());
  const [openState, setOpenState] = useState<OpenState>({ status: "idle" });

  // Request: ask main for app details once.
  useEffect(() => {
    window.api.invoke("app:get-info").then(setInfo);
  }, []);

  // Event: main reports window focus changes. The cleanup stops listening.
  useEffect(
    () => window.api.on("window:focus-changed", ({ focused }) => setFocused(focused)),
    [],
  );

  async function openThreads() {
    setOpenState({ status: "opening" });
    try {
      await window.api.invoke("browser:open-threads");
      setOpenState({ status: "opened" });
    } catch (error) {
      setOpenState({ status: "failed", message: ipcErrorMessage(error) });
    }
  }

  const opening = openState.status === "opening";

  return (
    <Main>
      <Title $dimmed={!focused}>Threads</Title>
      <Subtitle>
        Edit src/renderer/src/App.tsx to start building your app.
      </Subtitle>
      <Versions aria-label="Runtime versions">
        {info && <Version>{info.name} {info.version}</Version>}
        <Version>Electron {electron}</Version>
        <Version>Chromium {chrome}</Version>
        <Version>Node {node}</Version>
      </Versions>
      <Actions>
        <button
          type="button"
          onClick={openThreads}
          disabled={opening}
          aria-busy={opening}
        >
          {opening ? "Opening…" : "Open Threads"}
        </button>
        <Status role="status" aria-live="polite">
          {openState.status === "opened" && "Threads is open in Brave."}
          {openState.status === "failed" && openState.message}
        </Status>
      </Actions>
    </Main>
  );
}
