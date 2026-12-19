import { useId } from "react";
import styled from "styled-components";

const Row = styled.div`
  display: grid;
  grid-template-columns: auto 1fr;
  column-gap: ${({ theme }) => theme.space(2)};
  row-gap: ${({ theme }) => theme.space(0.5)};
  align-items: center;
`;

const Box = styled.input`
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: ${({ theme }) => theme.colors.accent};
  cursor: pointer;

  &:disabled {
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 2px;
  }
`;

// The label is the click target too, so make it tall enough to hit easily.
const Label = styled.label<{ $disabled: boolean }>`
  min-height: 28px;
  display: flex;
  align-items: center;
  font-size: 15px;
  color: ${({ theme }) => theme.colors.text};
  opacity: ${({ $disabled }) => ($disabled ? 0.5 : 1)};
  cursor: ${({ $disabled }) => ($disabled ? "default" : "pointer")};
`;

const Hint = styled.p`
  grid-column: 2;
  margin: 0;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Help text below the label. Screen readers announce it with the checkbox. */
  hint?: string;
}

/** A checkbox with its label to the right and optional help text below. */
export function Checkbox({ label, checked, onChange, disabled = false, hint }: CheckboxProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <Row>
      <Box
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.target.checked)}
      />
      <Label htmlFor={id} $disabled={disabled}>
        {label}
      </Label>
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </Row>
  );
}
