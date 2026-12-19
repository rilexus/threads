import { useId, useState, type ReactNode, type Ref } from "react";
import styled, { css } from "styled-components";
import { useStoredNumber } from "../hooks/useStoredNumber";
import { PanelToggle } from "./PanelToggle";
import { ResizeHandle } from "./ResizeHandle";

// The sidebar's width range, in pixels. Every sidebar shares one width.
const DEFAULT_WIDTH = 240;
const MIN_WIDTH = 180;
const MAX_WIDTH = 480;

// A plain container, not an <aside>: the column is the page's navigation, and
// its <nav> is the landmark screen readers list.
const Aside = styled.div<{ $collapsed: boolean; $resizing: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(4)};
  flex-shrink: 0;
  /* Keep room for the posts when the window is narrow. */
  max-width: 35vw;
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.space(4)};
  border-right: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.sidebar};
  /* The width follows the pointer while it's dragged. */
  transition: ${({ $resizing }) => ($resizing ? "none" : "width 150ms ease")};

  /* Collapsed, only the toggle stays, in a narrow strip. The extra "&"s and
     !important outrank the inline width. */
  ${({ $collapsed }) =>
    $collapsed &&
    css`
      &&& {
        width: 44px !important;
        padding: 8px;
        align-items: center;
        overflow: hidden;
      }
    `}
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space(2)};
`;

const Title = styled.h1<{ $dimmed: boolean }>`
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
  opacity: ${({ $dimmed }) => ($dimmed ? 0.5 : 1)};
  transition: opacity 150ms ease;
`;

const AddButton = styled.button`
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: ${({ theme }) => theme.colors.textSecondary};
  cursor: pointer;

  &:hover {
    background: ${({ theme }) => theme.colors.border};
    color: ${({ theme }) => theme.colors.text};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 1px;
  }
`;

const Nav = styled.nav`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
`;

// The row holds the item's buttons side by side, because a button can't
// contain another button.
const ItemRow = styled.div<{ $selected: boolean }>`
  display: flex;
  align-items: center;
  border-radius: 6px;
  background: ${({ theme, $selected }) => ($selected ? theme.colors.accent : "transparent")};
  color: ${({ theme, $selected }) => ($selected ? theme.colors.onAccent : theme.colors.text)};

  &:hover {
    background: ${({ theme, $selected }) => ($selected ? theme.colors.accent : theme.colors.border)};
  }

  /* Secondary buttons show on the selected row, on hover, and while a button
     in the row has focus. They stay in the tab order the whole time. */
  [data-reveal] {
    opacity: ${({ $selected }) => ($selected ? 1 : 0)};
  }

  &:hover [data-reveal],
  &:focus-within [data-reveal] {
    opacity: 1;
  }

  /* In an inactive window, the selection turns gray, so the active window
     stands out. */
  ${({ $selected, theme }) =>
    $selected &&
    css`
      [data-inactive] &,
      [data-inactive] &:hover {
        background: ${theme.colors.border};
        color: ${theme.colors.text};
      }
    `}
`;

const ItemButton = styled.button`
  flex: 1;
  min-width: 0;
  min-height: 28px;
  padding: ${({ theme }) => `${theme.space(1)} ${theme.space(2)}`};
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 1px;
  }
`;

const PlayButton = styled.button`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 1px;
  }
`;

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M6.8 7v4M9.2 7v4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3 1.8v8.4a.5.5 0 0 0 .76.43l6.8-4.2a.5.5 0 0 0 0-.86l-6.8-4.2A.5.5 0 0 0 3 1.8Z" fill="currentColor" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <rect x="2" y="2" width="8" height="8" rx="1.5" fill="currentColor" />
    </svg>
  );
}

interface SidebarItemProps {
  selected?: boolean;
  onSelect: () => void;
  /** Shows a play button at the end of the row. */
  onPlay?: () => void;
  /** Describes what the play button does, for screen readers and the tooltip. */
  playLabel?: string;
  /** Disables the play button, for example while another action runs. */
  playDisabled?: boolean;
  /** Turns the play button into a stop button while the item's action runs. */
  running?: boolean;
  onStop?: () => void;
  /** Describes what the stop button does, for screen readers and the tooltip. */
  stopLabel?: string;
  /** Shows a delete button before the play button. */
  onDelete?: () => void;
  /** Describes what the delete button does, for screen readers and the tooltip. */
  deleteLabel?: string;
  children: ReactNode;
}

/**
 * One selectable entry in the sidebar's navigation, with an optional play
 * button that becomes a stop button while the item's action runs.
 */
export function SidebarItem({
  selected = false,
  onSelect,
  onPlay,
  playLabel,
  playDisabled = false,
  running = false,
  onStop,
  stopLabel,
  onDelete,
  deleteLabel,
  children,
}: SidebarItemProps) {
  // One button switches between play and stop, so keyboard focus stays on it.
  const showStop = running && onStop !== undefined;
  const actionLabel = showStop ? stopLabel : playLabel;
  return (
    <ItemRow $selected={selected}>
      <ItemButton
        type="button"
        aria-current={selected ? "page" : undefined}
        onClick={onSelect}
      >
        {children}
      </ItemButton>
      {onDelete && (
        <PlayButton
          type="button"
          data-reveal
          onClick={onDelete}
          aria-label={deleteLabel}
          title={deleteLabel}
        >
          <TrashIcon />
        </PlayButton>
      )}
      {onPlay && (
        <PlayButton
          type="button"
          onClick={showStop ? onStop : onPlay}
          disabled={!showStop && playDisabled}
          aria-label={actionLabel}
          title={actionLabel}
        >
          {showStop ? <StopIcon /> : <PlayIcon />}
        </PlayButton>
      )}
    </ItemRow>
  );
}

const FooterButton = styled.button<{ $selected?: boolean }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  width: 100%;
  min-height: 28px;
  padding: ${({ theme }) => `${theme.space(1)} ${theme.space(2)}`};
  border: none;
  border-radius: 6px;
  background: ${({ theme, $selected }) => ($selected ? theme.colors.accent : "transparent")};
  color: ${({ theme, $selected }) => ($selected ? theme.colors.onAccent : theme.colors.text)};
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: ${({ theme, $selected }) => ($selected ? theme.colors.accent : theme.colors.border)};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 1px;
  }
`;

function GearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface SidebarSettingsButtonProps {
  ref?: Ref<HTMLButtonElement>;
  onClick: () => void;
  children: ReactNode;
}

/** Opens the settings page. Goes in the sidebar's footer. */
export function SidebarSettingsButton({ ref, onClick, children }: SidebarSettingsButtonProps) {
  return (
    <FooterButton ref={ref} type="button" onClick={onClick}>
      <GearIcon />
      {children}
    </FooterButton>
  );
}

function ChatIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3 3.5h10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H7l-3 2.5v-2.5H3a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface SidebarAssistantButtonProps {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** Shows the assistant in place of a search's posts. Goes in the sidebar's footer. */
export function SidebarAssistantButton({ selected, onClick, children }: SidebarAssistantButtonProps) {
  return (
    <FooterButton
      type="button"
      onClick={onClick}
      $selected={selected}
      aria-current={selected ? "page" : undefined}
    >
      <ChatIcon />
      {children}
    </FooterButton>
  );
}

/** Stacks the buttons in the sidebar's footer. */
export const SidebarFooter = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
`;

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

interface SidebarProps {
  title: string;
  /** Dims the title and grays the selection while the window is out of focus. */
  dimmed?: boolean;
  /** Shows a plus button next to the title. */
  onAdd?: () => void;
  /** Describes what the plus button adds, for screen readers and the tooltip. */
  addLabel?: string;
  /** Navigation items for the app's top-level sections. */
  children?: ReactNode;
  /** Controls below the navigation, such as settings. */
  footer?: ReactNode;
  collapsed: boolean;
  onToggle: () => void;
  /** What the toggle does in each state, for screen readers and the tooltip. */
  showLabel: string;
  hideLabel: string;
  /** Names the divider that resizes the sidebar, for screen readers. */
  resizeLabel: string;
}

/**
 * A column on the left edge of the window for top-level navigation. Drag its
 * right edge to resize it. The width is remembered.
 */
export function Sidebar({
  title,
  dimmed = false,
  onAdd,
  addLabel,
  children,
  footer,
  collapsed,
  onToggle,
  showLabel,
  hideLabel,
  resizeLabel,
}: SidebarProps) {
  const id = useId();
  const [width, setWidth] = useStoredNumber("sidebarWidth", DEFAULT_WIDTH);
  const [resizing, setResizing] = useState(false);
  const clampedWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));

  // The toggle comes first in both states, so it keeps keyboard focus when
  // the sidebar collapses or expands.
  return (
    <>
      <Aside
        id={id}
        $collapsed={collapsed}
        $resizing={resizing}
        style={{ width: clampedWidth }}
        data-inactive={dimmed || undefined}
      >
        <Header>
          <PanelToggle
            side="left"
            collapsed={collapsed}
            onToggle={onToggle}
            controls={id}
            showLabel={showLabel}
            hideLabel={hideLabel}
          />
          {!collapsed && (
            <>
              <Title $dimmed={dimmed}>{title}</Title>
              {onAdd && (
                <AddButton type="button" onClick={onAdd} aria-label={addLabel} title={addLabel}>
                  <PlusIcon />
                </AddButton>
              )}
            </>
          )}
        </Header>
        {!collapsed && (
          <>
            <Nav aria-label={title}>{children}</Nav>
            {footer}
          </>
        )}
      </Aside>
      {!collapsed && (
        <ResizeHandle
          side="left"
          width={clampedWidth}
          min={MIN_WIDTH}
          max={MAX_WIDTH}
          defaultWidth={DEFAULT_WIDTH}
          onResize={setWidth}
          dragging={resizing}
          onDraggingChange={setResizing}
          label={resizeLabel}
          controls={id}
        />
      )}
    </>
  );
}
