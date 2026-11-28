import styled from "styled-components";

const Button = styled.button`
  display: grid;
  place-items: center;
  flex-shrink: 0;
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

/** A window outline with a bar on the side the panel sits on. */
function PanelIcon({ side }: { side: "left" | "right" }) {
  const x = side === "left" ? 6 : 10;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <rect
        x="1.75"
        y="2.75"
        width="12.5"
        height="10.5"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path d={`M${x} 3v10`} stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

interface PanelToggleProps {
  /** Which edge of the window the panel is on. */
  side: "left" | "right";
  collapsed: boolean;
  onToggle: () => void;
  /** The ID of the panel it shows and hides. */
  controls: string;
  /** What the button does in each state, for screen readers and the tooltip. */
  showLabel: string;
  hideLabel: string;
}

/** Shows or hides a side panel. */
export function PanelToggle({
  side,
  collapsed,
  onToggle,
  controls,
  showLabel,
  hideLabel,
}: PanelToggleProps) {
  const label = collapsed ? showLabel : hideLabel;
  return (
    <Button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      aria-controls={controls}
      aria-label={label}
      title={label}
    >
      <PanelIcon side={side} />
    </Button>
  );
}
