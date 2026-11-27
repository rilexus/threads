import type { ReactNode } from "react";
import styled from "styled-components";

const Bar = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.space(2)};
  flex-shrink: 0;
  min-height: 52px;
  padding: 0 ${({ theme }) => theme.space(4)};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.background};
`;

interface TopBarProps {
  /** Accessible name for the bar, announced by screen readers. */
  label: string;
  /** Controls, aligned to the end of the bar. */
  children: ReactNode;
}

/** A toolbar across the top of the content area. */
export function TopBar({ label, children }: TopBarProps) {
  return (
    <Bar role="toolbar" aria-label={label}>
      {children}
    </Bar>
  );
}
