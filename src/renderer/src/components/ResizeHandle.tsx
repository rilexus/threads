import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import styled from "styled-components";

// Takes no room in the layout. The grab area straddles the panel's border.
const Slot = styled.div`
  position: relative;
  flex-shrink: 0;
  width: 0;
`;

const Grip = styled.div<{ $dragging: boolean }>`
  position: absolute;
  inset: 0 -4px;
  z-index: 1;
  cursor: col-resize;
  touch-action: none;

  /* A line over the border shows on hover, while dragging, and with focus. */
  &::after {
    content: "";
    position: absolute;
    inset: 0 3px;
    background: ${({ theme }) => theme.colors.accent};
    opacity: ${({ $dragging }) => ($dragging ? 1 : 0)};
    transition: opacity 100ms ease;
  }

  &:hover::after,
  &:focus-visible::after {
    opacity: 1;
  }

  &:focus-visible {
    outline: none;
  }
`;

// How far one arrow key press moves the edge, in pixels. Shift moves it more.
const STEP = 16;
const LARGE_STEP = 64;

interface ResizeHandleProps {
  /** Which side of the window the panel is on. Dragging away from that side widens it. */
  side: "left" | "right";
  width: number;
  min: number;
  max: number;
  /** The width a double-click restores. */
  defaultWidth: number;
  onResize: (width: number) => void;
  /** Called when a drag starts and ends, so the panel can pause its width animation. */
  onDraggingChange: (dragging: boolean) => void;
  dragging: boolean;
  label: string;
  /** The ID of the panel it resizes. */
  controls: string;
}

/**
 * A vertical divider that resizes the panel next to it. Drag it, use the
 * arrow keys, Home, or End while it has focus, or double-click it to restore
 * the default width.
 */
export function ResizeHandle({
  side,
  width,
  min,
  max,
  defaultWidth,
  onResize,
  onDraggingChange,
  dragging,
  label,
  controls,
}: ResizeHandleProps) {
  const start = useRef({ x: 0, width: 0 });
  const direction = side === "left" ? 1 : -1;
  const clamp = (value: number) => Math.round(Math.min(max, Math.max(min, value)));

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, width };
    onDraggingChange(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    onResize(clamp(start.current.width + (event.clientX - start.current.x) * direction));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    onDraggingChange(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? LARGE_STEP : STEP;
    const next =
      event.key === "ArrowRight"
        ? width + step * direction
        : event.key === "ArrowLeft"
          ? width - step * direction
          : event.key === "Home"
            ? min
            : event.key === "End"
              ? max
              : null;
    if (next === null) return;
    event.preventDefault();
    onResize(clamp(next));
  }

  return (
    <Slot>
      <Grip
        role="separator"
        aria-orientation="vertical"
        aria-label={label}
        aria-controls={controls}
        aria-valuenow={width}
        aria-valuemin={min}
        aria-valuemax={max}
        tabIndex={0}
        $dragging={dragging}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => onResize(defaultWidth)}
        onKeyDown={handleKeyDown}
      />
    </Slot>
  );
}
