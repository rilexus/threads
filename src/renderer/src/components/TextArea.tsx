import { useId, type TextareaHTMLAttributes } from "react";
import styled from "styled-components";

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
`;

const Label = styled.label`
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Input = styled.textarea`
  min-height: 96px;
  padding: ${({ theme }) => theme.space(2)} ${({ theme }) => theme.space(3)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
  font-size: 15px;
  line-height: 1.4;
  resize: vertical;

  &::placeholder {
    color: ${({ theme }) => theme.colors.textSecondary};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: -1px;
  }
`;

const Hint = styled.p`
  margin: 0;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Help text below the field. Screen readers announce it with the field. */
  hint?: string;
}

/** A multiline text input with a visible label above it and optional help text below. */
export function TextArea({ label, hint, onChange, ...inputProps }: TextAreaProps) {
  const id = useId();
  const hintId = `${id}-hint`;

  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        rows={4}
        aria-describedby={hint ? hintId : undefined}
        {...inputProps}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </Field>
  );
}
