import { useState, type FormEvent } from "react";
import styled from "styled-components";
import { Button } from "./Button";
import { Dialog, DialogActions } from "./Dialog";
import { TextField } from "./TextField";
import { useI18n } from "../i18n";

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(4)};
`;

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
  /** Called with the trimmed thread when the person adds it. */
  onSubmit: (thread: string) => void;
}

/** Asks for the name of a new thread. */
export function SearchDialog({ open, onClose, onSubmit }: SearchDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onClose={onClose} title={t.searchDialog.title}>
      <SearchForm onCancel={onClose} onSubmit={onSubmit} />
    </Dialog>
  );
}

// A separate component so its state resets each time the dialog opens.
function SearchForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (thread: string) => void;
}) {
  const { t } = useI18n();
  const [thread, setThread] = useState("");
  const trimmed = thread.trim();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (trimmed) onSubmit(trimmed);
  }

  return (
    <Form onSubmit={submit}>
      <TextField
        label={t.searchDialog.threadLabel}
        type="search"
        value={thread}
        onChange={setThread}
        placeholder={t.searchDialog.placeholder}
        autoFocus
      />
      <DialogActions>
        <Button type="button" onClick={onCancel}>
          {t.searchDialog.cancel}
        </Button>
        <Button type="submit" $primary disabled={!trimmed}>
          {t.searchDialog.add}
        </Button>
      </DialogActions>
    </Form>
  );
}
