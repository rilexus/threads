import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styled from "styled-components";
import { Appearance } from "../../../shared/appearance";
import { InvokeChannel, MAX_LLM_KEY_LENGTH, type AppInfo } from "../../../shared/ipc";
import { useI18n } from "../i18n";
import { useStoredBoolean } from "../hooks/useStoredBoolean";
import { useSidebarMenuToggle } from "../hooks/useSidebarMenuToggle";
import { Button } from "../components/Button";
import { TextField } from "../components/TextField";
import { LanguagePicker } from "../components/LanguagePicker";
import { SegmentedControl } from "../components/SegmentedControl";
import { Sidebar, SidebarItem } from "../components/Sidebar";

// The column right of the settings sidebar. It scrolls on its own.
const Main = styled.main`
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => `${theme.space(6)} ${theme.space(8)}`};
  background: ${({ theme }) => theme.colors.background};

  @media (max-width: 900px) {
    padding: ${({ theme }) => `${theme.space(5)} ${theme.space(5)}`};
  }
`;

const Page = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(6)};
  max-width: 560px;
  margin: 0 auto;
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space(3)};
`;

const Title = styled.h2`
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.01em;

  &:focus {
    outline: none;
  }
`;

// Reports a setting that couldn't be saved. It stays in the page while empty
// so screen readers announce new messages.
const Status = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};

  &:empty {
    display: none;
  }
`;

const Group = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(2)};
`;

const GroupTitle = styled.h3`
  margin: 0;
  padding: 0 ${({ theme }) => theme.space(1)};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Card = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(5)};
  padding: ${({ theme }) => theme.space(4)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.surface};
`;

const AppName = styled.p`
  margin: 0;
  font-weight: 600;
`;

const Secondary = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Versions = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space(2)};
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Version = styled.li`
  padding: ${({ theme }) => `${theme.space(1)} ${theme.space(3)}`};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 6px;
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.textSecondary};
  font-family: ${({ theme }) => theme.font.mono};
  font-size: 12px;
`;

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
`;

const KeyForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(2)};
`;

const Hint = styled.p`
  margin: 0;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.space(2)};
`;

// Confirms a saved or removed key. It stays in the page while empty so
// screen readers announce new messages.
const KeyStatus = styled.p`
  flex: 1;
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

/** A card of related settings, with an optional heading above it. */
function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <Group aria-labelledby={title ? titleId : undefined}>
      {title && <GroupTitle id={titleId}>{title}</GroupTitle>}
      <Card>{children}</Card>
    </Group>
  );
}

/** The settings tabs, in sidebar order. Add a tab here and render it below. */
const tabs = ["general"] as const;
type Tab = (typeof tabs)[number];

interface SettingsPageProps {
  /** Leaves the settings page. */
  onClose: () => void;
  /** Dims the sidebar title while the window is out of focus. */
  dimmed?: boolean;
}

/**
 * The app's settings, with a sidebar of tabs. Changes apply and save right
 * away, so there's no Save button. Renders two columns, for a flex row.
 */
export function SettingsPage({ onClose, dimmed = false }: SettingsPageProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("general");
  const [sidebarCollapsed, setSidebarCollapsed] = useStoredBoolean(
    "settingsSidebarCollapsed",
    false,
  );
  useSidebarMenuToggle(sidebarCollapsed, setSidebarCollapsed);
  const [error, setError] = useState("");
  const titleRef = useRef<HTMLHeadingElement>(null);

  const tabLabels: Record<Tab, string> = { general: t.settings.general };

  // Move focus to the page title, so keyboard and screen reader users start
  // at the top of the page.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // Escape leaves the page, unless a dialog in front of it uses it.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest("dialog")) return;
      onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <>
      <Sidebar
        title={t.settings.title}
        dimmed={dimmed}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        showLabel={t.sidebar.show}
        hideLabel={t.sidebar.hide}
        resizeLabel={t.sidebar.resize}
      >
        {tabs.map((id) => (
          <SidebarItem key={id} selected={id === tab} onSelect={() => setTab(id)}>
            {tabLabels[id]}
          </SidebarItem>
        ))}
      </Sidebar>
      <Main>
        <Page aria-labelledby="settings-title">
          <Header>
            <Title id="settings-title" ref={titleRef} tabIndex={-1}>
              {tabLabels[tab]}
            </Title>
            <Button type="button" onClick={onClose}>
              {t.settings.done}
            </Button>
          </Header>
          <Status role="status" aria-live="polite">
            {error}
          </Status>
          {tab === "general" && <GeneralSettings onError={setError} />}
        </Page>
      </Main>
    </>
  );
}

/** Language, appearance, and version details. */
function GeneralSettings({ onError }: { onError: (message: string) => void }) {
  const { t } = useI18n();
  const { electron, chrome, node } = window.api.versions;
  const [info, setInfo] = useState<AppInfo | null>(null);
  // Null until main reports the saved value, so the control doesn't flash
  // the wrong option.
  const [appearance, setAppearance] = useState<Appearance | null>(null);

  useEffect(() => {
    window.api.invoke(InvokeChannel.AppGetInfo).then(setInfo).catch(() => {});
    window.api
      .invoke(InvokeChannel.SettingsGetAppearance)
      .then(setAppearance)
      .catch(() => setAppearance(Appearance.System));
  }, []);

  async function changeAppearance(next: Appearance) {
    const previous = appearance;
    setAppearance(next);
    onError("");
    try {
      setAppearance(await window.api.invoke(InvokeChannel.SettingsSetAppearance, next));
    } catch (error) {
      setAppearance(previous);
      onError(t.settings.saveFailed(error instanceof Error ? error.message : String(error)));
    }
  }

  return (
    <>
      <SettingsGroup>
        <LanguagePicker />
        {appearance && (
          <SegmentedControl
            label={t.settings.appearance}
            options={[
              { value: Appearance.System, label: t.settings.system },
              { value: Appearance.Light, label: t.settings.light },
              { value: Appearance.Dark, label: t.settings.dark },
            ]}
            value={appearance}
            onChange={(next) => void changeAppearance(next)}
            description={t.settings.appearanceHint}
          />
        )}
      </SettingsGroup>

      <SettingsGroup title={t.settings.ai}>
        <LlmKeyField onError={onError} />
      </SettingsGroup>

      <SettingsGroup title={t.settings.about}>
        <Stack>
          <AppName>{info?.name ?? t.sidebar.title}</AppName>
          {info && <Secondary>{t.settings.version(info.version)}</Secondary>}
        </Stack>
        <Stack>
          <Secondary>{t.settings.builtWith}</Secondary>
          <Versions>
            <Version>Electron {electron}</Version>
            <Version>Chromium {chrome}</Version>
            <Version>Node.js {node}</Version>
          </Versions>
        </Stack>
      </SettingsGroup>
    </>
  );
}

/**
 * The LLM API key. Unlike other settings, it saves on Save, not as you type.
 * Main never sends the saved key back, so the field starts empty and its
 * placeholder says whether a key is saved.
 */
function LlmKeyField({ onError }: { onError: (message: string) => void }) {
  const { t } = useI18n();
  const hintId = useId();
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    window.api
      .invoke(InvokeChannel.SettingsGetLlmKey)
      .then((state) => setSaved(state.saved))
      .catch(() => {});
  }, []);

  async function save(key: string | null) {
    setBusy(true);
    setStatus("");
    onError("");
    try {
      const state = await window.api.invoke(InvokeChannel.SettingsSetLlmKey, key);
      setSaved(state.saved);
      setDraft("");
      setStatus(key === null ? t.settings.keyRemoved : t.settings.keySaved);
    } catch (error) {
      onError(t.settings.saveFailed(error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyForm
      onSubmit={(event) => {
        event.preventDefault();
        if (draft.trim()) void save(draft.trim());
      }}
    >
      <TextField
        type="password"
        label={t.settings.llmKey}
        value={draft}
        onChange={(value) => {
          setDraft(value);
          setStatus("");
        }}
        placeholder={saved ? t.settings.llmKeySavedPlaceholder : t.settings.llmKeyPlaceholder}
        maxLength={MAX_LLM_KEY_LENGTH}
        aria-describedby={hintId}
      />
      <Hint id={hintId}>{t.settings.llmKeyHint}</Hint>
      <Actions>
        <KeyStatus role="status" aria-live="polite">
          {status}
        </KeyStatus>
        {saved && (
          <Button type="button" disabled={busy} onClick={() => void save(null)}>
            {t.settings.removeKey}
          </Button>
        )}
        <Button type="submit" $primary disabled={busy || !draft.trim()}>
          {t.settings.saveKey}
        </Button>
      </Actions>
    </KeyForm>
  );
}
