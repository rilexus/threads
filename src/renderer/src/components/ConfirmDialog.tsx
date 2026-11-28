import styled from "styled-components";
import { Button } from "./Button";
import { Dialog, DialogActions } from "./Dialog";

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  cancelLabel: string;
  confirmLabel: string;
  /** Shows the confirm button in the danger color, for actions that delete. */
  destructive?: boolean;
  onConfirm: () => void;
  /** Called on Cancel, Escape, or a click outside the dialog. */
  onClose: () => void;
}

/**
 * Asks the person to confirm an action that's hard to reverse. Cancel comes
 * first, so it has focus when the dialog opens and Enter doesn't confirm by
 * accident.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  cancelLabel,
  confirmLabel,
  destructive = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <Message>{message}</Message>
      <DialogActions>
        <Button type="button" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          $destructive={destructive}
          $primary={!destructive}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
