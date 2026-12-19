import { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { EventChannel, InvokeChannel } from "../../shared/ipc";
import { Button } from "./components/Button";
import { FilterBar } from "./components/FilterBar";
import { SearchDialog } from "./components/SearchDialog";
import { SearchResults } from "./components/SearchResults";
import { Assistant } from "./components/Assistant";
import { AppBar, type AppSection } from "./components/AppBar";
import { Sidebar, SidebarItem } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import type { SearchSettings } from "../../shared/searches";
import { fromRecord, insertAt, mergePosts, type Search } from "./search";
import { SettingsPage } from "./pages/SettingsPage";
import { UndoBar } from "./components/UndoBar";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { isWithinTimeRange, type SearchResult } from "../../shared/search";
import { useI18n } from "./i18n";
import { useStoredBoolean } from "./hooks/useStoredBoolean";
import { useSidebarMenuToggle } from "./hooks/useSidebarMenuToggle";
import { useAssistant } from "./hooks/useAssistant";
import { useAutoReply } from "./hooks/useAutoReply";
import { AutoReplyPanel } from "./components/AutoReplyPanel";
import type { ConversationSummary } from "../../shared/agent";

// The app bar above the section that shows.
const Shell = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
`;

const Layout = styled.div`
  display: flex;
  flex: 1;
  min-height: 0;
`;

// The middle column: the top bar above the scrolling content.
const Center = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  height: 100%;
  background: ${({ theme }) => theme.colors.background};
`;

// Shown in the conversations sidebar until the first conversation is saved.
const EmptyNote = styled.p`
  margin: 0;
  padding: ${({ theme }) => `0 ${theme.space(2)}`};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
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
// or the ID of the search whose crawl runs.
type BrowserState =
  | { status: "idle" }
  | { status: "running"; task: string }
  | { status: "done"; message: string }
  | { status: "failed"; message: string };

interface DeletedPost {
  /** From PostsDelete, for PostsRestore. */
  token: string;
  searchId: string;
  post: SearchResult;
  /** Where the post was in its search's list. */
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
  const [searches, setSearches] = useState<Search[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useStoredBoolean("sidebarCollapsed", false);
  const [filterBarCollapsed, setFilterBarCollapsed] = useStoredBoolean("filterBarCollapsed", false);
  const [autoReplyCollapsed, setAutoReplyCollapsed] = useStoredBoolean("autoReplyPanelCollapsed", false);
  const [autoReply, setAutoReply] = useAutoReply();
  // The section the app bar shows.
  const [section, setSection] = useState<AppSection>("searches");
  // Whether the settings page shows instead of the section.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const assistant = useAssistant(ipcErrorMessage);
  // The conversation the person asked to delete, until they confirm or cancel.
  const [conversationToDelete, setConversationToDelete] = useState<ConversationSummary | null>(null);
  // While settings show, the menu toggles the settings sidebar instead. Both
  // sections share one sidebar state.
  useSidebarMenuToggle(sidebarCollapsed, setSidebarCollapsed, !settingsOpen);
  // The search the person asked to delete, until they confirm or cancel.
  const [searchToDelete, setSearchToDelete] = useState<Search | null>(null);
  // Searches deleted this session, so a crawl that ends because its search was
  // deleted reports that instead of a crawl summary.
  const deletedSearchIds = useRef(new Set<string>());
  // Posts deleted this session, newest last, so Undo can put them back.
  const [deletedPosts, setDeletedPosts] = useState<DeletedPost[]>([]);
  const selectedSearch =
    searches.find((search) => search.id === selectedId) ?? null;

  // Request: load the saved searches once.
  useEffect(() => {
    window.api
      .invoke(InvokeChannel.SearchesList)
      .then((records) => setSearches(records.map(fromRecord)))
      .catch((error) =>
        setBrowserState({
          status: "failed",
          message: t.status.loadSearchesFailed(ipcErrorMessage(error)),
        }),
      );
  }, []);

  // Event: the person chose Settings in the app menu.
  useEffect(() => window.api.on(EventChannel.MenuOpenSettings, () => setSettingsOpen(true)), []);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // When settings close, return focus to the app bar's Settings button, so
  // keyboard users keep their place.
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const settingsWasOpen = useRef(false);
  useEffect(() => {
    if (settingsWasOpen.current && !settingsOpen) settingsButtonRef.current?.focus();
    settingsWasOpen.current = settingsOpen;
  }, [settingsOpen]);

  /** Shows a section, leaving the settings page if it shows. */
  function selectSection(next: AppSection) {
    setSection(next);
    setSettingsOpen(false);
  }

  /** Shows a search's posts, leaving the settings page if it shows. */
  function selectSearch(id: string) {
    setSelectedId(id);
    selectSection("searches");
  }

  // Event: main reports window focus changes. The cleanup stops listening.
  useEffect(
    () =>
      window.api.on(EventChannel.WindowFocusChanged, ({ focused }) =>
        setFocused(focused),
      ),
    [],
  );

  // Event: a running crawl found new posts. Add them to its search.
  useEffect(
    () =>
      window.api.on(EventChannel.SearchPostsFound, ({ searchId, posts }) =>
        setSearches((current) =>
          current.map((search) =>
            search.id === searchId
              ? { ...search, results: mergePosts(search.results, posts) }
              : search,
          ),
        ),
      ),
    [],
  );

  // Request: load a search's saved posts the first time it's selected. Posts
  // a running crawl added in the meantime are kept.
  const postsLoaded = useRef(new Set<string>());
  useEffect(() => {
    if (!selectedId || postsLoaded.current.has(selectedId)) return;
    const searchId = selectedId;
    postsLoaded.current.add(searchId);
    window.api
      .invoke(InvokeChannel.SearchesListPosts, searchId)
      .then((saved) =>
        setSearches((current) =>
          current.map((search) =>
            search.id === searchId
              ? { ...search, results: mergePosts(saved, search.results ?? []) }
              : search,
          ),
        ),
      )
      .catch((error) => {
        postsLoaded.current.delete(searchId);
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

  function openSearches() {
    void runInBrowser("open", async () => {
      await window.api.invoke(InvokeChannel.BrowserOpenThreads);
      return t.status.threadsOpen;
    });
  }

  /**
   * Crawls Threads for the search's query, or for its name when the query is
   * empty, until the person clicks stop. Posts new to the search arrive as
   * SearchPostsFound events and are added to its list. Selects the search so
   * its posts show.
   */
  function playSearch(search: Search) {
    const query = search.filters.query.trim() || search.name;
    selectSearch(search.id);
    void runInBrowser(search.id, async () => {
      const { found, saved } = await window.api.invoke(
        InvokeChannel.BrowserSearchThreads,
        search.id,
        query,
        search.filters.filter,
        search.filters.period,
      );
      if (deletedSearchIds.current.has(search.id)) {
        return t.status.searchDeleted(search.name);
      }
      return t.status.crawlStopped(query, found, saved);
    });
  }

  function stopSearch(search: Search) {
    void window.api.invoke(InvokeChannel.BrowserStopSearch, search.id);
  }

  // The selected search's posts within its time range. Older ones stay saved
  // and show again when the range is longer. Posts that don't fit the
  // search's preference are never saved.
  const allPosts = selectedSearch?.results ?? null;
  const visiblePosts =
    allPosts && selectedSearch
      ? allPosts.filter((post) => isWithinTimeRange(post.publishedAt, selectedSearch.filters.period))
      : allPosts;
  const hiddenCount = (allPosts?.length ?? 0) - (visiblePosts?.length ?? 0);

  const browserBusy = browserState.status === "running";
  const runningTask =
    browserState.status === "running" ? browserState.task : null;
  const opening = browserBusy && browserState.task === "open";

  /**
   * Saves a new search and selects it. When a search with this name already
   * exists, ignoring case, the database returns it and it's selected instead.
   */
  async function addSearch(name: string) {
    setSearchDialogOpen(false);
    try {
      const record = await window.api.invoke(InvokeChannel.SearchesCreate, name);
      setSearches((current) =>
        current.some((search) => search.id === record.id)
          ? current
          : [...current, fromRecord(record)],
      );
      selectSearch(record.id);
    } catch (error) {
      setBrowserState({
        status: "failed",
        message: t.status.saveSearchFailed(ipcErrorMessage(error)),
      });
    }
  }

  /** Removes a post from the screen right away and deletes it from the database. */
  async function deletePost(searchId: string, post: SearchResult) {
    const index =
      searches.find((search) => search.id === searchId)?.results?.findIndex((p) => p.id === post.id) ??
      -1;
    setSearches((current) =>
      current.map((search) =>
        search.id === searchId
          ? { ...search, results: search.results?.filter((p) => p.id !== post.id) ?? null }
          : search,
      ),
    );
    try {
      const token = await window.api.invoke(InvokeChannel.PostsDelete, searchId, post.id);
      if (token) {
        setDeletedPosts((current) => [...current, { token, searchId, post, index }]);
      }
    } catch (error) {
      // Put it back on screen, since it's still in the database.
      setSearches((current) =>
        current.map((search) =>
          search.id === searchId
            ? { ...search, results: insertAt(search.results, post, index) }
            : search,
        ),
      );
      setBrowserState({
        status: "failed",
        message: t.status.deletePostFailed(ipcErrorMessage(error)),
      });
    }
  }

  /** Restores the most recently deleted post to its place in its search. */
  async function undoDelete() {
    const last = deletedPosts.at(-1);
    if (!last) return;
    setDeletedPosts((current) => current.slice(0, -1));
    try {
      const restored = await window.api.invoke(InvokeChannel.PostsRestore, last.token);
      if (!restored) throw new Error(t.status.restorePostFailed);
      setSearches((current) =>
        current.map((search) =>
          search.id === last.searchId
            ? { ...search, results: insertAt(search.results, restored, last.index) }
            : search,
        ),
      );
      // Show the restored post's search, so the person sees it come back.
      selectSearch(last.searchId);
    } catch {
      setBrowserState({ status: "failed", message: t.status.restorePostFailed });
    }
  }

  /** Deletes a search and its posts, after the person confirms. */
  async function deleteSearch(search: Search) {
    setSearchToDelete(null);
    try {
      deletedSearchIds.current.add(search.id);
      await window.api.invoke(InvokeChannel.SearchesDelete, search.id);
      setSearches((current) => current.filter((t) => t.id !== search.id));
      setSelectedId((current) => (current === search.id ? null : current));
      // Its posts are gone, so they can't be undeleted.
      setDeletedPosts((current) => current.filter((p) => p.searchId !== search.id));
      postsLoaded.current.delete(search.id);
      setBrowserState({ status: "done", message: t.status.searchDeleted(search.name) });
    } catch (error) {
      deletedSearchIds.current.delete(search.id);
      setBrowserState({
        status: "failed",
        message: t.status.deleteSearchFailed(ipcErrorMessage(error)),
      });
    }
  }

  /** Updates a search's filters on screen right away and saves them. */
  function setSearchSettings(id: string, filters: SearchSettings) {
    setSearches((current) =>
      current.map((search) =>
        search.id === id ? { ...search, filters } : search,
      ),
    );
    window.api
      .invoke(InvokeChannel.SearchesUpdateSettings, id, filters)
      .catch((error) =>
        setBrowserState({
          status: "failed",
          message: t.status.saveFiltersFailed(ipcErrorMessage(error)),
        }),
      );
  }

  return (
    <Shell>
      <AppBar
        section={settingsOpen ? null : section}
        onSelect={selectSection}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen(!settingsOpen)}
        settingsRef={settingsButtonRef}
        dimmed={!focused}
      />
      <Layout>
        {settingsOpen ? (
          <SettingsPage onClose={closeSettings} dimmed={!focused} />
        ) : section === "assistant" ? (
          <>
            <Sidebar
              title={t.conversations.title}
              dimmed={!focused}
              onAdd={assistant.reset}
              addLabel={t.assistant.newConversation}
              collapsed={sidebarCollapsed}
              onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
              showLabel={t.sidebar.show}
              hideLabel={t.sidebar.hide}
              resizeLabel={t.sidebar.resize}
            >
              {assistant.conversations.length === 0 && <EmptyNote>{t.conversations.empty}</EmptyNote>}
              {assistant.conversations.map((conversation) => (
                <SidebarItem
                  key={conversation.id}
                  selected={conversation.id === assistant.conversationId}
                  onSelect={() => assistant.open(conversation.id)}
                  onDelete={() => setConversationToDelete(conversation)}
                  deleteLabel={t.conversations.delete(conversation.title)}
                >
                  {conversation.title}
                </SidebarItem>
              ))}
            </Sidebar>
            <Center>
              <Assistant assistant={assistant} />
            </Center>
            <AutoReplyPanel
              settings={autoReply}
              onChange={setAutoReply}
              collapsed={autoReplyCollapsed}
              onToggle={() => setAutoReplyCollapsed(!autoReplyCollapsed)}
            />
          </>
        ) : (
          <>
            <Sidebar
              title={t.sidebar.title}
              dimmed={!focused}
              onAdd={() => setSearchDialogOpen(true)}
              addLabel={t.sidebar.newSearch}
              collapsed={sidebarCollapsed}
              onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
              showLabel={t.sidebar.show}
              hideLabel={t.sidebar.hide}
              resizeLabel={t.sidebar.resize}
            >
              {searches.map((search) => (
                <SidebarItem
                  key={search.id}
                  selected={search.id === selectedId}
                  onSelect={() => selectSearch(search.id)}
                  onPlay={() => playSearch(search)}
                  playLabel={t.sidebar.play(search.filters.query.trim() || search.name)}
                  playDisabled={browserBusy}
                  running={runningTask === search.id}
                  onStop={() => stopSearch(search)}
                  stopLabel={t.sidebar.stop(search.filters.query.trim() || search.name)}
                  onDelete={() => setSearchToDelete(search)}
                  deleteLabel={t.sidebar.delete(search.name)}
                >
                  {search.name}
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
                    if (selectedSearch) void deletePost(selectedSearch.id, post);
                  }}
                  searchName={selectedSearch?.name ?? null}
                  results={visiblePosts}
                  hiddenCount={hiddenCount}
                  crawling={
                    browserState.status === "running" &&
                    browserState.task === selectedSearch?.id
                  }
                />
              </Main>
            </Center>
            <FilterBar
              collapsed={filterBarCollapsed}
              onToggle={() => setFilterBarCollapsed(!filterBarCollapsed)}
              searchName={selectedSearch?.name ?? null}
              filters={selectedSearch?.filters ?? null}
              onChange={(filters) => {
                if (selectedSearch) setSearchSettings(selectedSearch.id, filters);
              }}
            />
          </>
        )}
        <ConfirmDialog
          open={searchToDelete !== null}
          title={searchToDelete ? t.deleteDialog.title(searchToDelete.name) : ""}
          message={t.deleteDialog.message}
          cancelLabel={t.deleteDialog.cancel}
          confirmLabel={t.deleteDialog.confirm}
          destructive
          onConfirm={() => {
            if (searchToDelete) void deleteSearch(searchToDelete);
          }}
          onClose={() => setSearchToDelete(null)}
        />
        <ConfirmDialog
          open={conversationToDelete !== null}
          title={conversationToDelete ? t.conversations.deleteDialog.title(conversationToDelete.title) : ""}
          message={t.conversations.deleteDialog.message}
          cancelLabel={t.deleteDialog.cancel}
          confirmLabel={t.deleteDialog.confirm}
          destructive
          onConfirm={() => {
            if (conversationToDelete) assistant.remove(conversationToDelete.id);
            setConversationToDelete(null);
          }}
          onClose={() => setConversationToDelete(null)}
        />
        <SearchDialog
          open={searchDialogOpen}
          onClose={() => setSearchDialogOpen(false)}
          onSubmit={addSearch}
        />
      </Layout>
    </Shell>
  );
}
