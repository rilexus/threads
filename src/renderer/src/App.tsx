import { useEffect, useState } from "react";
import styled from "styled-components";
import { EventChannel, InvokeChannel, type AppInfo } from "../../shared/ipc";
import { Button } from "./components/Button";
import { FilterBar, type Filters } from "./components/FilterBar";
import { SearchDialog } from "./components/SearchDialog";
import { SearchResults } from "./components/SearchResults";
import { Sidebar, SidebarItem } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { createThread, type Thread } from "./thread";

const Layout = styled.div`
  display: flex;
  height: 100%;
`;

// The middle column: the top bar above the scrolling content.
const Center = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  height: 100%;
`;

const Main = styled.main`
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(3)};
  padding: ${({ theme }) => theme.space(4)};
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

// Reports the result of the top bar's action, right below the bar. It stays
// in the page while empty so screen readers announce new messages.
const Status = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

// One Chrome action runs at a time. `task` is "open" for the top bar's button,
// or the ID of the thread whose search runs.
type BrowserState =
  | { status: "idle" }
  | { status: "running"; task: string }
  | { status: "done"; message: string }
  | { status: "failed"; message: string };

/** IPC wraps errors as "Error invoking remote method '…': Error: <message>". */
function ipcErrorMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(
    /^Error invoking remote method '[^']+': (?:\w*Error: )?/,
    "",
  );
}

export function App() {
  const { electron, chrome, node } = window.api.versions;
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [focused, setFocused] = useState(() => document.hasFocus());
  const [browserState, setBrowserState] = useState<BrowserState>({
    status: "idle",
  });
  const [searchDialogOpen, setSearchDialogOpen] = useState(false);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedThread =
    threads.find((thread) => thread.id === selectedId) ?? null;

  // Request: ask main for app details once.
  useEffect(() => {
    window.api.invoke(InvokeChannel.AppGetInfo).then(setInfo);
  }, []);

  // Event: main reports window focus changes. The cleanup stops listening.
  useEffect(
    () =>
      window.api.on(EventChannel.WindowFocusChanged, ({ focused }) =>
        setFocused(focused),
      ),
    [],
  );

  /** Runs one Chrome action. `action` resolves with the message to show when it's done. */
  async function runInBrowser(task: string, action: () => Promise<string>) {
    setBrowserState({ status: "running", task });
    try {
      const message = await action();
      setBrowserState({ status: "done", message });
    } catch (error) {
      setBrowserState({ status: "failed", message: ipcErrorMessage(error) });
    }
  }

  function openThreads() {
    void runInBrowser("open", async () => {
      await window.api.invoke(InvokeChannel.BrowserOpenThreads);
      return "Threads is open in Chrome.";
    });
  }

  /**
   * Searches Threads for the thread's query, or for its name when the query is
   * empty, and stores the results on the thread. Selects the thread so its
   * results show.
   */
  function playThread(thread: Thread) {
    const query = thread.filters.query.trim() || thread.name;
    setSelectedId(thread.id);
    void runInBrowser(thread.id, async () => {
      const results = await window.api.invoke(
        InvokeChannel.BrowserSearchThreads,
        thread.id,
        query,
        thread.filters.filter,
      );
      setThreads((current) =>
        current.map((t) => (t.id === thread.id ? { ...t, results } : t)),
      );
      return `Found ${results.length} ${results.length === 1 ? "result" : "results"} for “${query}”.`;
    });
  }

  function stopThread(thread: Thread) {
    void window.api.invoke(InvokeChannel.BrowserStopSearch, thread.id);
  }

  const browserBusy = browserState.status === "running";
  const runningTask =
    browserState.status === "running" ? browserState.task : null;
  const opening = browserBusy && browserState.task === "open";

  function addThread(name: string) {
    // A name that's already in the list, ignoring case, selects that thread
    // instead of adding a second one.
    const existing = threads.find(
      (thread) => thread.name.toLowerCase() === name.toLowerCase(),
    );
    if (existing) {
      setSelectedId(existing.id);
    } else {
      const thread = createThread(name);
      setThreads((current) => [...current, thread]);
      setSelectedId(thread.id);
    }
    setSearchDialogOpen(false);
  }

  function setThreadFilters(id: string, filters: Filters) {
    setThreads((current) =>
      current.map((thread) =>
        thread.id === id ? { ...thread, filters } : thread,
      ),
    );
  }

  return (
    <Layout>
      <Sidebar
        title="Threads"
        dimmed={!focused}
        onAdd={() => setSearchDialogOpen(true)}
        addLabel="New search"
      >
        {threads.map((thread) => (
          <SidebarItem
            key={thread.id}
            selected={thread.id === selectedId}
            onSelect={() => setSelectedId(thread.id)}
            onPlay={() => playThread(thread)}
            playLabel={`Search Threads for “${thread.filters.query.trim() || thread.name}”`}
            playDisabled={browserBusy}
            running={runningTask === thread.id}
            onStop={() => stopThread(thread)}
            stopLabel={`Stop the search for “${thread.filters.query.trim() || thread.name}”`}
          >
            {thread.name}
          </SidebarItem>
        ))}
      </Sidebar>
      <Center>
        <Main>
          <Status role="status" aria-live="polite">
            {(browserState.status === "done" ||
              browserState.status === "failed") &&
              browserState.message}
          </Status>
          <SearchResults
            threadName={selectedThread?.name ?? null}
            results={selectedThread?.results ?? null}
            loading={
              browserState.status === "running" &&
              browserState.task === selectedThread?.id
            }
          />
        </Main>
      </Center>
      <FilterBar
        threadName={selectedThread?.name ?? null}
        filters={selectedThread?.filters ?? null}
        onChange={(filters) => {
          if (selectedThread) setThreadFilters(selectedThread.id, filters);
        }}
      />
      <SearchDialog
        open={searchDialogOpen}
        onClose={() => setSearchDialogOpen(false)}
        onSubmit={addThread}
      />
    </Layout>
  );
}
