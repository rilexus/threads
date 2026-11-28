import { useId } from "react";
import styled from "styled-components";

const Fieldset = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
`;

const Legend = styled.legend`
  padding: 0;
  margin-bottom: ${({ theme }) => theme.space(1)};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Description = styled.p`
  margin: ${({ theme }) => theme.space(1)} 0 0;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Track = styled.div`
  display: flex;
  padding: 2px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.background};
`;

const Segment = styled.label`
  flex: 1;
  min-width: 0;
  position: relative;
  display: grid;
  place-items: center;
  min-height: 28px;
  padding: 0 ${({ theme }) => theme.space(1)};
  border-radius: 6px;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.text};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;

  &:has(input:checked) {
    background: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.onAccent};
    font-weight: 600;
  }

  &:has(input:focus-visible) {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 1px;
  }
`;

// The native radio stays in the page for keyboard and screen reader support,
// but the segment draws its look.
const Radio = styled.input`
  position: absolute;
  inset: 0;
  margin: 0;
  opacity: 0;
  cursor: pointer;
`;

interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** A short hint below the options. Screen readers read it with the group. */
  description?: string;
}

/** A row of mutually exclusive options. Arrow keys move between them. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  description,
}: SegmentedControlProps<T>) {
  const name = useId();
  const descriptionId = useId();

  return (
    <Fieldset aria-describedby={description ? descriptionId : undefined}>
      <Legend>{label}</Legend>
      <Track>
        {options.map((option) => (
          // The tooltip shows labels that don't fit a narrow panel.
          <Segment key={option.value} title={option.label}>
            <Radio
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </Segment>
        ))}
      </Track>
      {description && <Description id={descriptionId}>{description}</Description>}
    </Fieldset>
  );
}
