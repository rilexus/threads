import styled from "styled-components";

/**
 * A text button. Use `$primary` for the action that completes the task, and
 * `$destructive` for one that deletes something.
 */
export const Button = styled.button<{ $primary?: boolean; $destructive?: boolean }>`
  min-height: 32px;
  padding: 0 ${({ theme }) => theme.space(4)};
  border: 1px solid
    ${({ theme, $primary, $destructive }) =>
      $destructive ? theme.colors.danger : $primary ? theme.colors.accent : theme.colors.border};
  border-radius: 8px;
  background: ${({ theme, $primary, $destructive }) =>
    $destructive ? theme.colors.danger : $primary ? theme.colors.accent : theme.colors.surface};
  color: ${({ theme, $primary, $destructive }) =>
    $destructive ? theme.colors.onDanger : $primary ? theme.colors.onAccent : theme.colors.text};
  font: inherit;
  font-weight: ${({ $primary, $destructive }) => ($primary || $destructive ? 600 : 400)};
  white-space: nowrap;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 2px;
  }
`;
