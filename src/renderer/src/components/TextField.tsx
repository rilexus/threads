import type { InputHTMLAttributes } from "react";
import styled from "styled-components";

const Label = styled.label`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Input = styled.input`
  min-height: 36px;
  padding: 0 ${({ theme }) => theme.space(3)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
  font-size: 15px;

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: -1px;
  }
`;

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** A text input with a visible label above it. */
export function TextField({ label, onChange, ...inputProps }: TextFieldProps) {
  return (
    <Label>
      {label}
      <Input
        autoComplete="off"
        spellCheck={false}
        {...inputProps}
        onChange={(event) => onChange(event.target.value)}
      />
    </Label>
  );
}
