import type { ReactNode } from "react";
import styled from "styled-components";

const Aside = styled.aside`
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

  /* Give the content more room in narrow windows. */
  @media (max-width: 900px) {
    width: 200px;
  }
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space(2)};
`;

const Title = styled.h1<{ $dimmed: boolean }>`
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
  playLabel = "Play",
  playDisabled = false,
  running = false,
  onStop,
  stopLabel = "Stop",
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
  addLabel?: string;
  /** Navigation items for the app's top-level sections. */
  children?: ReactNode;
}

/** A column on the left edge of the window for top-level navigation. */
export function Sidebar({ title, dimmed = false, onAdd, addLabel = "Add", children }: SidebarProps) {
  return (
    <Aside>
      <Header>
        <Title $dimmed={dimmed}>{title}</Title>
        {onAdd && (
          <AddButton type="button" onClick={onAdd} aria-label={addLabel} title={addLabel}>
            <PlusIcon />
          </AddButton>
        )}
      </Header>
      <Nav aria-label={title}>{children}</Nav>
    </Aside>
  );
}
