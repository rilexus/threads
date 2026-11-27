import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import styled, { keyframes } from "styled-components";

const appear = keyframes`
  from { opacity: 0; transform: translateY(4px) scale(0.98); }
  to { opacity: 1; transform: none; }
`;

const Root = styled.dialog`
  width: min(420px, calc(100vw - 32px));
  padding: 0;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.2);

  &[open] {
    animation: ${appear} 150ms ease-out;
  }

  &::backdrop {
    background: rgba(0, 0, 0, 0.3);
  }
`;

// The content fills the dialog, so a click that lands on the dialog element
// itself is a click on the backdrop.
const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(4)};
  padding: ${({ theme }) => theme.space(5)};
`;

const Title = styled.h2`
  margin: 0;
  font-size: 17px;
  font-weight: 600;
`;

/** A row of buttons at the bottom of a dialog, aligned to the end. */
export const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.space(2)};
`;

interface DialogProps {
  open: boolean;
  /** Called when the dialog closes: Escape, a click outside, or `open` set to false. */
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/**
 * A modal dialog built on the native `<dialog>` element, which keeps focus
 * inside it, closes on Escape, and makes the rest of the window inert.
 */
export function Dialog({ open, onClose, title, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function onBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <Root ref={ref} aria-labelledby={titleId} onClose={onClose} onClick={onBackdropClick}>
      {/* Render the content only while open, so it resets each time. */}
      {open && (
        <Content>
          <Title id={titleId}>{title}</Title>
          {children}
        </Content>
      )}
    </Root>
  );
}
