import type { ReactNode, Ref } from "react";
import styled, { css } from "styled-components";
import { useI18n } from "../i18n";

/** The app's top-level sections, one tab each. */
export type AppSection = "searches" | "assistant";

// On macOS the bar replaces the title bar: the window's traffic lights sit at
// its left end, and dragging it moves the window. See src/main/index.ts.
const inTitleBar = window.api.platform === "darwin";
// Leaves room for the traffic lights: 18 px from the edge, three 12 px
// buttons 8 px apart, and the same 18 px again after them.
const TRAFFIC_LIGHTS_WIDTH = 88;

const Bar = styled.header`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(1)};
  flex-shrink: 0;
  height: 48px;
  padding: 0 ${({ theme }) => theme.space(3)};
  padding-left: ${({ theme }) => (inTitleBar ? `${TRAFFIC_LIGHTS_WIDTH}px` : theme.space(3))};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  /* Clear on macOS, so the window's material shows, as in the side columns. */
  background: ${({ theme }) => theme.colors.sidebar};
  user-select: none;
  ${inTitleBar &&
  css`
    -webkit-app-region: drag;
  `}
`;

const Tabs = styled.nav`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(1)};
`;

const Spacer = styled.div`
  flex: 1;
`;

// Shared by the tabs and the Settings button: a rounded shape that turns
// solid while its section shows.
const control = css<{ $current: boolean; $dimmed: boolean }>`
  display: flex;
  align-items: center;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: ${({ theme, $current }) => ($current ? theme.colors.background : "transparent")};
  color: ${({ theme, $dimmed }) => ($dimmed ? theme.colors.textSecondary : theme.colors.text)};
  font: inherit;
  cursor: pointer;
  -webkit-app-region: no-drag;

  &:hover {
    background: ${({ theme, $current }) => ($current ? theme.colors.background : theme.colors.border)};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 1px;
  }
`;

const Tab = styled.button<{ $current: boolean; $dimmed: boolean }>`
  ${control}
  gap: ${({ theme }) => theme.space(2)};
  padding: 0 ${({ theme }) => theme.space(4)} 0 ${({ theme }) => theme.space(3)};
  font-size: 15px;
`;

const IconButton = styled.button<{ $current: boolean; $dimmed: boolean }>`
  ${control}
  justify-content: center;
  width: 32px;
  padding: 0;
`;

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.4 10.4 14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** A pointer with sparks: something that acts for you. */
function AssistantIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M6.5 6.5 14 9.2l-3.2 1.6L9.2 14z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M4.5 1.5v2M1.5 4.5h2M2.3 2.3l1.3 1.3M7.4 2.3 6.1 3.6M2.3 7.4l1.3-1.3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A cog with eight teeth around a hole. */
function GearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M13.27 6.84 14.94 7.12v1.76l-1.67.28-.72 1.75.98 1.38-1.24 1.24-1.38-.98-1.75.72-.28 1.67H7.12l-.28-1.67-1.75-.72-1.38.98-1.24-1.24.98-1.38-.72-1.75-1.67-.28V7.12l1.67-.28.72-1.75-.98-1.38 1.24-1.24 1.38.98 1.75-.72.28-1.67h1.76l.28 1.67 1.75.72 1.38-.98 1.24 1.24-.98 1.38z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

interface AppBarProps {
  /** The section that shows, or null while settings show instead. */
  section: AppSection | null;
  onSelect: (section: AppSection) => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  /** The Settings button, so focus can return to it when settings close. */
  settingsRef?: Ref<HTMLButtonElement>;
  /** Grays the labels while the window is out of focus, as macOS does. */
  dimmed?: boolean;
}

/**
 * The bar across the top of the window: a tab for each section, and the
 * Settings button at the end. On macOS it's also the window's title bar.
 */
export function AppBar({
  section,
  onSelect,
  settingsOpen,
  onToggleSettings,
  settingsRef,
  dimmed = false,
}: AppBarProps) {
  const { t } = useI18n();
  const tabs: { id: AppSection; label: string; icon: ReactNode }[] = [
    { id: "searches", label: t.appBar.searches, icon: <SearchIcon /> },
    { id: "assistant", label: t.appBar.assistant, icon: <AssistantIcon /> },
  ];

  return (
    <Bar>
      <Tabs aria-label={t.appBar.label}>
        {tabs.map(({ id, label, icon }) => (
          <Tab
            key={id}
            type="button"
            $current={id === section}
            $dimmed={dimmed}
            aria-current={id === section ? "page" : undefined}
            onClick={() => onSelect(id)}
          >
            {icon}
            {label}
          </Tab>
        ))}
      </Tabs>
      <Spacer />
      <IconButton
        ref={settingsRef}
        type="button"
        $current={settingsOpen}
        $dimmed={dimmed}
        aria-pressed={settingsOpen}
        aria-label={t.appBar.settings}
        title={t.appBar.settings}
        onClick={onToggleSettings}
      >
        <GearIcon />
      </IconButton>
    </Bar>
  );
}
