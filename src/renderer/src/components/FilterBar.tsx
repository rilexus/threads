import styled from "styled-components";
import { SearchFilter } from "../../../shared/search";
import { SegmentedControl } from "./SegmentedControl";
import { TextField } from "./TextField";

const Aside = styled.aside`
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

  /* Give the content more room in narrow windows. */
  @media (max-width: 900px) {
    width: 220px;
  }
`;

const Header = styled.header`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(0.5)};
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

export interface Filters {
  query: string;
  filter: SearchFilter;
}

const filterOptions = [
  { value: SearchFilter.Top, label: "Top" },
  { value: SearchFilter.Recent, label: "Recent" },
  { value: SearchFilter.Profiles, label: "Profiles" },
] as const;

interface FilterBarProps {
  /** The selected thread's name, or null when no thread is selected. */
  threadName: string | null;
  filters: Filters | null;
  onChange: (filters: Filters) => void;
}

/** A column on the right edge of the window with the selected thread's filters. */
export function FilterBar({ threadName, filters, onChange }: FilterBarProps) {
  return (
    <Aside aria-labelledby="filter-bar-title">
      <Header>
        <Title id="filter-bar-title">Filters</Title>
        <Subtitle title={threadName ?? undefined}>
          {threadName ?? "Select a thread to set its filters."}
        </Subtitle>
      </Header>
      {filters && (
        <>
          <TextField
            label="Search query"
            type="search"
            value={filters.query}
            onChange={(query) => onChange({ ...filters, query })}
          />
          <SegmentedControl
            label="Filter"
            options={filterOptions}
            value={filters.filter}
            onChange={(filter) => onChange({ ...filters, filter })}
          />
        </>
      )}
    </Aside>
  );
}
