import styled from "styled-components";
import { Button } from "./Button";

const Bar = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => `${theme.space(2)} ${theme.space(3)}`};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.surface};
`;

const Message = styled.p`
  flex: 1;
  margin: 0;
  font-size: 13px;
`;

interface UndoBarProps {
  message: string;
  undoLabel: string;
  dismissLabel: string;
  onUndo: () => void;
  onDismiss: () => void;
}

/** Reports an action that can be undone, with buttons to undo it or dismiss the bar. */
export function UndoBar({ message, undoLabel, dismissLabel, onUndo, onDismiss }: UndoBarProps) {
  return (
    <Bar>
      <Message role="status">{message}</Message>
      <Button type="button" $primary onClick={onUndo}>
        {undoLabel}
      </Button>
      <Button type="button" onClick={onDismiss}>
        {dismissLabel}
      </Button>
    </Bar>
  );
}
