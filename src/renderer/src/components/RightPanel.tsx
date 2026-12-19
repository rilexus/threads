import { useId, useState, type ReactNode } from "react";
import styled, { css } from "styled-components";
import { useStoredNumber } from "../hooks/useStoredNumber";
import { PanelToggle } from "./PanelToggle";
import { ResizeHandle } from "./ResizeHandle";

// The panel's width range, in pixels.
const DEFAULT_WIDTH = 260;
const MIN_WIDTH = 220;
const MAX_WIDTH = 560;

const Aside = styled.aside<{ $collapsed: boolean; $resizing: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(4)};
  flex-shrink: 0;
  /* Keep room for the content when the window is narrow. */
  max-width: 40vw;
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.space(4)};
  border-left: 1px solid ${({ theme }) => theme.colors.border};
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
  align-items: flex-start;
  gap: ${({ theme }) => theme.space(2)};
`;

const Heading = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(0.5)};
  flex: 1;
  min-width: 0;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
`;

const Subtitle = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

interface RightPanelProps {
  title: string;
  /** A line under the title, such as what the panel applies to. */
  subtitle?: string;
  /** Where the panel's width is remembered. */
  widthKey: string;
  collapsed: boolean;
  onToggle: () => void;
  /** What the toggle does in each state, for screen readers and the tooltip. */
  showLabel: string;
  hideLabel: string;
  /** Names the divider that resizes the panel, for screen readers. */
  resizeLabel: string;
  children?: ReactNode;
}

/**
 * A column on the right edge of the window. Drag its left edge to resize it.
 * The width is remembered.
 */
export function RightPanel({
  title,
  subtitle,
  widthKey,
  collapsed,
  onToggle,
  showLabel,
  hideLabel,
  resizeLabel,
  children,
}: RightPanelProps) {
  const id = useId();
  const [width, setWidth] = useStoredNumber(widthKey, DEFAULT_WIDTH);
  const [resizing, setResizing] = useState(false);
  const clampedWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));

  return (
    <>
      {!collapsed && (
        <ResizeHandle
          side="right"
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
      <Aside id={id} $collapsed={collapsed} $resizing={resizing} style={{ width: clampedWidth }} aria-label={title}>
        <Header>
          {!collapsed && (
            <Heading>
              <Title>{title}</Title>
              {subtitle !== undefined && <Subtitle title={subtitle}>{subtitle}</Subtitle>}
            </Heading>
          )}
          <PanelToggle
            side="right"
            collapsed={collapsed}
            onToggle={onToggle}
            controls={id}
            showLabel={showLabel}
            hideLabel={hideLabel}
          />
        </Header>
        {!collapsed && children}
      </Aside>
    </>
  );
}
