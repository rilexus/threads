import { useId, type ReactNode } from "react";
import styled, { css } from "styled-components";
import { PanelToggle } from "./PanelToggle";

const Aside = styled.aside<{ $collapsed: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(4)};
  width: 240px;
  flex-shrink: 0;
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.space(4)};
  border-right: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surface};
  transition: width 150ms ease;

  /* Give the content more room in narrow windows. */
  @media (max-width: 900px) {
    width: 200px;
  }

  /* Collapsed, only the toggle stays, in a narrow strip. The extra "&"s
     outrank the narrow-window width above. */
  ${({ $collapsed }) =>
    $collapsed &&
    css`
      &&& {
        width: 44px;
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
  playLabel: string;
  /** Disables the play button, for example while another action runs. */
  playDisabled?: boolean;
  /** Turns the play button into a stop button while the item's action runs. */
  running?: boolean;
  onStop?: () => void;
  /** Describes what the stop button does, for screen readers and the tooltip. */
  stopLabel: string;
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
        aria-current={selected ? "true" : undefined}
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

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

interface SidebarProps {
  title: string;
  /** Dims the title while the window is out of focus. */
  dimmed?: boolean;
  /** Shows a plus button next to the title. */
  onAdd?: () => void;
  /** Describes what the plus button adds, for screen readers and the tooltip. */
  addLabel: string;
  /** Navigation items for the app's top-level sections. */
  children?: ReactNode;
  /** Controls below the navigation, such as settings. */
  footer?: ReactNode;
  collapsed: boolean;
  onToggle: () => void;
  /** What the toggle does in each state, for screen readers and the tooltip. */
  showLabel: string;
  hideLabel: string;
}

/** A column on the left edge of the window for top-level navigation. */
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
}: SidebarProps) {
  const id = useId();

  // The toggle comes first in both states, so it keeps keyboard focus when
  // the sidebar collapses or expands.
  return (
    <Aside id={id} $collapsed={collapsed} aria-label={title}>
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
  );
}
