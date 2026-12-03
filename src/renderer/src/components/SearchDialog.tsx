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
  /** Called with the trimmed search when the person adds it. */
  onSubmit: (search: string) => void;
}

/** Asks for the name of a new search. */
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
  onSubmit: (search: string) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const trimmed = search.trim();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (trimmed) onSubmit(trimmed);
  }

  return (
    <Form onSubmit={submit}>
      <TextField
        label={t.searchDialog.nameLabel}
        type="search"
        value={search}
        onChange={setSearch}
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
