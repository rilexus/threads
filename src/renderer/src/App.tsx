import { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { EventChannel, InvokeChannel } from "../../shared/ipc";
import { Button } from "./components/Button";
import { FilterBar } from "./components/FilterBar";
import { SearchDialog } from "./components/SearchDialog";
import { SearchResults } from "./components/SearchResults";
import { Sidebar, SidebarItem, SidebarSettingsButton } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import type { ThreadFilters } from "../../shared/threads";
import { fromRecord, insertAt, mergePosts, type Thread } from "./thread";
import { SettingsPage } from "./pages/SettingsPage";
import { UndoBar } from "./components/UndoBar";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { isWithinTimeRange, type SearchResult } from "../../shared/search";
import { useI18n } from "./i18n";
import { useStoredBoolean } from "./hooks/useStoredBoolean";
import { useSidebarMenuToggle } from "./hooks/useSidebarMenuToggle";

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

interface DeletedPost {
  /** From PostsDelete, for PostsRestore. */
  token: string;
  threadId: string;
  post: SearchResult;
  /** Where the post was in its thread's list. */
  index: number;
}

/** IPC wraps errors as "Error invoking remote method '…': Error: <message>". */
function ipcErrorMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(
    /^Error invoking remote method '[^']+': (?:\w*Error: )?/,
    "",
  );
}

export function App() {
  const { t } = useI18n();
  const [focused, setFocused] = useState(() => document.hasFocus());
  const [browserState, setBrowserState] = useState<BrowserState>({
    status: "idle",
  });
  const [searchDialogOpen, setSearchDialogOpen] = useState(false);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useStoredBoolean("sidebarCollapsed", false);
  const [filterBarCollapsed, setFilterBarCollapsed] = useStoredBoolean("filterBarCollapsed", false);
  // Whether the settings page shows instead of the selected thread's posts.
  const [settingsOpen, setSettingsOpen] = useState(false);
  // While settings show, the menu toggles the settings sidebar instead.
  useSidebarMenuToggle(sidebarCollapsed, setSidebarCollapsed, !settingsOpen);
  // The thread the person asked to delete, until they confirm or cancel.
  const [threadToDelete, setThreadToDelete] = useState<Thread | null>(null);
  // Threads deleted this session, so a crawl that ends because its thread was
  // deleted reports that instead of a crawl summary.
  const deletedThreadIds = useRef(new Set<string>());
  // Posts deleted this session, newest last, so Undo can put them back.
  const [deletedPosts, setDeletedPosts] = useState<DeletedPost[]>([]);
  const selectedThread =
    threads.find((thread) => thread.id === selectedId) ?? null;

  // Request: load the saved threads once.
  useEffect(() => {
    window.api
      .invoke(InvokeChannel.ThreadsList)
      .then((records) => setThreads(records.map(fromRecord)))
      .catch((error) =>
        setBrowserState({
          status: "failed",
          message: t.status.loadThreadsFailed(ipcErrorMessage(error)),
        }),
      );
  }, []);

  // Event: the person chose Settings in the app menu.
  useEffect(() => window.api.on(EventChannel.MenuOpenSettings, () => setSettingsOpen(true)), []);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // The sidebar is hidden while settings show. When it comes back, return
  // focus to its Settings button, so keyboard users keep their place.
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const settingsWasOpen = useRef(false);
  useEffect(() => {
    if (settingsWasOpen.current && !settingsOpen) settingsButtonRef.current?.focus();
    settingsWasOpen.current = settingsOpen;
  }, [settingsOpen]);

  /** Shows a thread's posts, leaving the settings page if it shows. */
  function selectThread(id: string) {
    setSelectedId(id);
    setSettingsOpen(false);
  }

  // Event: main reports window focus changes. The cleanup stops listening.
  useEffect(
    () =>
      window.api.on(EventChannel.WindowFocusChanged, ({ focused }) =>
        setFocused(focused),
      ),
    [],
  );

  // Event: a running crawl found new posts. Add them to its thread.
  useEffect(
    () =>
      window.api.on(EventChannel.SearchPostsFound, ({ threadId, posts }) =>
        setThreads((current) =>
          current.map((thread) =>
            thread.id === threadId
              ? { ...thread, results: mergePosts(thread.results, posts) }
              : thread,
          ),
        ),
      ),
    [],
  );

  // Request: load a thread's saved posts the first time it's selected. Posts
  // a running crawl added in the meantime are kept.
  const postsLoaded = useRef(new Set<string>());
  useEffect(() => {
    if (!selectedId || postsLoaded.current.has(selectedId)) return;
    const threadId = selectedId;
    postsLoaded.current.add(threadId);
    window.api
      .invoke(InvokeChannel.ThreadsListPosts, threadId)
      .then((saved) =>
        setThreads((current) =>
          current.map((thread) =>
            thread.id === threadId
              ? { ...thread, results: mergePosts(saved, thread.results ?? []) }
              : thread,
          ),
        ),
      )
      .catch((error) => {
        postsLoaded.current.delete(threadId);
        setBrowserState({
          status: "failed",
          message: t.status.loadPostsFailed(ipcErrorMessage(error)),
        });
      });
  }, [selectedId]);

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
      return t.status.threadsOpen;
    });
  }

  /**
   * Crawls Threads for the thread's query, or for its name when the query is
   * empty, until the person clicks stop. Posts new to the thread arrive as
   * SearchPostsFound events and are added to its list. Selects the thread so
   * its posts show.
   */
  function playThread(thread: Thread) {
    const query = thread.filters.query.trim() || thread.name;
    selectThread(thread.id);
    void runInBrowser(thread.id, async () => {
      const { found, saved } = await window.api.invoke(
        InvokeChannel.BrowserSearchThreads,
        thread.id,
        query,
        thread.filters.filter,
        thread.filters.period,
      );
      if (deletedThreadIds.current.has(thread.id)) {
        return t.status.threadDeleted(thread.name);
      }
      return t.status.crawlStopped(query, found, saved);
    });
  }

  function stopThread(thread: Thread) {
    void window.api.invoke(InvokeChannel.BrowserStopSearch, thread.id);
  }

  // The selected thread's posts within its time range. Older ones stay saved
  // and show again when the range is longer.
  const allPosts = selectedThread?.results ?? null;
  const visiblePosts =
    allPosts && selectedThread
      ? allPosts.filter((post) => isWithinTimeRange(post.publishedAt, selectedThread.filters.period))
      : allPosts;
  const hiddenCount = (allPosts?.length ?? 0) - (visiblePosts?.length ?? 0);

  const browserBusy = browserState.status === "running";
  const runningTask =
    browserState.status === "running" ? browserState.task : null;
  const opening = browserBusy && browserState.task === "open";

  /**
   * Saves a new thread and selects it. When a thread with this name already
   * exists, ignoring case, the database returns it and it's selected instead.
   */
  async function addThread(name: string) {
    setSearchDialogOpen(false);
    try {
      const record = await window.api.invoke(InvokeChannel.ThreadsCreate, name);
      setThreads((current) =>
        current.some((thread) => thread.id === record.id)
          ? current
          : [...current, fromRecord(record)],
      );
      selectThread(record.id);
    } catch (error) {
      setBrowserState({
        status: "failed",
        message: t.status.saveThreadFailed(ipcErrorMessage(error)),
      });
    }
  }

  /** Removes a post from the screen right away and deletes it from the database. */
  async function deletePost(threadId: string, post: SearchResult) {
    const index =
      threads.find((thread) => thread.id === threadId)?.results?.findIndex((p) => p.id === post.id) ??
      -1;
    setThreads((current) =>
      current.map((thread) =>
        thread.id === threadId
          ? { ...thread, results: thread.results?.filter((p) => p.id !== post.id) ?? null }
          : thread,
      ),
    );
    try {
      const token = await window.api.invoke(InvokeChannel.PostsDelete, threadId, post.id);
      if (token) {
        setDeletedPosts((current) => [...current, { token, threadId, post, index }]);
      }
    } catch (error) {
      // Put it back on screen, since it's still in the database.
      setThreads((current) =>
        current.map((thread) =>
          thread.id === threadId
            ? { ...thread, results: insertAt(thread.results, post, index) }
            : thread,
        ),
      );
      setBrowserState({
        status: "failed",
        message: t.status.deletePostFailed(ipcErrorMessage(error)),
      });
    }
  }

  /** Restores the most recently deleted post to its place in its thread. */
  async function undoDelete() {
    const last = deletedPosts.at(-1);
    if (!last) return;
    setDeletedPosts((current) => current.slice(0, -1));
    try {
      const restored = await window.api.invoke(InvokeChannel.PostsRestore, last.token);
      if (!restored) throw new Error(t.status.restorePostFailed);
      setThreads((current) =>
        current.map((thread) =>
          thread.id === last.threadId
            ? { ...thread, results: insertAt(thread.results, restored, last.index) }
            : thread,
        ),
      );
      // Show the restored post's thread, so the person sees it come back.
      selectThread(last.threadId);
    } catch {
      setBrowserState({ status: "failed", message: t.status.restorePostFailed });
    }
  }

  /** Deletes a thread and its posts, after the person confirms. */
  async function deleteThread(thread: Thread) {
    setThreadToDelete(null);
    try {
      deletedThreadIds.current.add(thread.id);
      await window.api.invoke(InvokeChannel.ThreadsDelete, thread.id);
      setThreads((current) => current.filter((t) => t.id !== thread.id));
      setSelectedId((current) => (current === thread.id ? null : current));
      // Its posts are gone, so they can't be undeleted.
      setDeletedPosts((current) => current.filter((p) => p.threadId !== thread.id));
      postsLoaded.current.delete(thread.id);
      setBrowserState({ status: "done", message: t.status.threadDeleted(thread.name) });
    } catch (error) {
      deletedThreadIds.current.delete(thread.id);
      setBrowserState({
        status: "failed",
        message: t.status.deleteThreadFailed(ipcErrorMessage(error)),
      });
    }
  }

  /** Updates a thread's filters on screen right away and saves them. */
  function setThreadFilters(id: string, filters: ThreadFilters) {
    setThreads((current) =>
      current.map((thread) =>
        thread.id === id ? { ...thread, filters } : thread,
      ),
    );
    window.api
      .invoke(InvokeChannel.ThreadsUpdateFilters, id, filters)
      .catch((error) =>
        setBrowserState({
          status: "failed",
          message: t.status.saveFiltersFailed(ipcErrorMessage(error)),
        }),
      );
  }

  return (
    <Layout>
      {settingsOpen ? (
        <SettingsPage onClose={closeSettings} dimmed={!focused} />
      ) : (
        <>
          <Sidebar
            title={t.sidebar.title}
            dimmed={!focused}
            onAdd={() => setSearchDialogOpen(true)}
            addLabel={t.sidebar.newThread}
            footer={
              <SidebarSettingsButton ref={settingsButtonRef} onClick={() => setSettingsOpen(true)}>
                {t.sidebar.settings}
              </SidebarSettingsButton>
            }
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
            showLabel={t.sidebar.show}
            hideLabel={t.sidebar.hide}
          >
            {threads.map((thread) => (
              <SidebarItem
                key={thread.id}
                selected={thread.id === selectedId}
                onSelect={() => selectThread(thread.id)}
                onPlay={() => playThread(thread)}
                playLabel={t.sidebar.play(thread.filters.query.trim() || thread.name)}
                playDisabled={browserBusy}
                running={runningTask === thread.id}
                onStop={() => stopThread(thread)}
                stopLabel={t.sidebar.stop(thread.filters.query.trim() || thread.name)}
                onDelete={() => setThreadToDelete(thread)}
                deleteLabel={t.sidebar.delete(thread.name)}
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
              {deletedPosts.length > 0 && (
                <UndoBar
                  message={t.results.postDeleted}
                  undoLabel={t.results.undo}
                  dismissLabel={t.results.dismiss}
                  onUndo={undoDelete}
                  onDismiss={() => setDeletedPosts([])}
                />
              )}
              <SearchResults
                onDelete={(post) => {
                  if (selectedThread) void deletePost(selectedThread.id, post);
                }}
                threadName={selectedThread?.name ?? null}
                results={visiblePosts}
                hiddenCount={hiddenCount}
                crawling={
                  browserState.status === "running" &&
                  browserState.task === selectedThread?.id
                }
              />
            </Main>
          </Center>
          <FilterBar
            collapsed={filterBarCollapsed}
            onToggle={() => setFilterBarCollapsed(!filterBarCollapsed)}
            threadName={selectedThread?.name ?? null}
            filters={selectedThread?.filters ?? null}
            onChange={(filters) => {
              if (selectedThread) setThreadFilters(selectedThread.id, filters);
            }}
          />
        </>
      )}
      <ConfirmDialog
        open={threadToDelete !== null}
        title={threadToDelete ? t.deleteDialog.title(threadToDelete.name) : ""}
        message={t.deleteDialog.message}
        cancelLabel={t.deleteDialog.cancel}
        confirmLabel={t.deleteDialog.confirm}
        destructive
        onConfirm={() => {
          if (threadToDelete) void deleteThread(threadToDelete);
        }}
        onClose={() => setThreadToDelete(null)}
      />
      <SearchDialog
        open={searchDialogOpen}
        onClose={() => setSearchDialogOpen(false)}
        onSubmit={addThread}
      />
    </Layout>
  );
}
