import { useId } from "react";
import styled, { css } from "styled-components";
import { PanelToggle } from "./PanelToggle";
import { SearchFilter, TimeRange } from "../../../shared/search";
import type { ThreadFilters } from "../../../shared/threads";
import { SegmentedControl } from "./SegmentedControl";
import { TextField } from "./TextField";
import { useI18n } from "../i18n";

const Aside = styled.aside<{ $collapsed: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(4)};
  width: 260px;
  flex-shrink: 0;
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.space(4)};
  border-left: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surface};
  transition: width 150ms ease;

  /* Give the content more room in narrow windows. */
  @media (max-width: 900px) {
    width: 220px;
  }

  /* Collapsed, only the toggle stays, in a narrow strip. The extra "&"s
     outrank the narrow-window width above. */
  ${({ $collapsed }) =>
    $collapsed &&
    css`
      &&& {
        width: 44px;
        padding: 8px;
        align-items: center;
        overflow: hidden;
      }
    `}
`;

const Header = styled.header`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.space(2)};
`;

const Heading = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(0.5)};
  flex: 1;
  min-width: 0;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
`;

const Subtitle = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

interface FilterBarProps {
  /** The selected thread's name, or null when no thread is selected. */
  threadName: string | null;
  filters: ThreadFilters | null;
  onChange: (filters: ThreadFilters) => void;
  collapsed: boolean;
  onToggle: () => void;
}

/** A column on the right edge of the window with the selected thread's filters. */
export function FilterBar({
  threadName,
  filters,
  onChange,
  collapsed,
  onToggle,
}: FilterBarProps) {
  const { t } = useI18n();
  const id = useId();

  return (
    <Aside id={id} $collapsed={collapsed} aria-label={t.filterBar.title}>
      <Header>
        {!collapsed && (
          <Heading>
            <Title>{t.filterBar.title}</Title>
            <Subtitle title={threadName ?? undefined}>
              {threadName ?? t.filterBar.noThread}
            </Subtitle>
          </Heading>
        )}
        <PanelToggle
          side="right"
          collapsed={collapsed}
          onToggle={onToggle}
          controls={id}
          showLabel={t.filterBar.show}
          hideLabel={t.filterBar.hide}
        />
      </Header>
      {!collapsed && filters && (
        <>
          <TextField
            label={t.filterBar.query}
            type="search"
            value={filters.query}
            onChange={(query) => onChange({ ...filters, query })}
          />
          <SegmentedControl
            label={t.filterBar.filter}
            options={[
              { value: SearchFilter.Top, label: t.filterBar.top },
              { value: SearchFilter.Recent, label: t.filterBar.recent },
              { value: SearchFilter.Profiles, label: t.filterBar.profiles },
            ]}
            value={filters.filter}
            onChange={(filter) => onChange({ ...filters, filter })}
          />
          <SegmentedControl
            label={t.filterBar.period}
            options={[
              { value: TimeRange.Day, label: t.filterBar.day },
              { value: TimeRange.ThreeDays, label: t.filterBar.threeDays },
              { value: TimeRange.Week, label: t.filterBar.week },
              { value: TimeRange.Month, label: t.filterBar.month },
            ]}
            value={filters.period}
            onChange={(period) => onChange({ ...filters, period })}
          />
        </>
      )}
    </Aside>
  );
}
