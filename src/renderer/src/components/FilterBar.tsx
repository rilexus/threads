import { useId, useState } from "react";
import styled, { css } from "styled-components";
import { useStoredNumber } from "../hooks/useStoredNumber";
import { PanelToggle } from "./PanelToggle";
import { ResizeHandle } from "./ResizeHandle";
import { SearchFilter, TimeRange } from "../../../shared/search";
import { MAX_PREFERENCE_LENGTH, type SearchSettings } from "../../../shared/searches";
import { SegmentedControl } from "./SegmentedControl";
import { TextArea } from "./TextArea";
import { TextField } from "./TextField";
import { useI18n } from "../i18n";

// The filter bar's width range, in pixels.
const DEFAULT_WIDTH = 260;
const MIN_WIDTH = 220;
const MAX_WIDTH = 560;

const Aside = styled.aside<{ $collapsed: boolean; $resizing: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(4)};
  flex-shrink: 0;
  /* Keep room for the posts when the window is narrow. */
  max-width: 40vw;
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.space(4)};
  border-left: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surface};
  /* The width follows the pointer while it's dragged. */
  transition: ${({ $resizing }) => ($resizing ? "none" : "width 150ms ease")};

  /* Collapsed, only the toggle stays, in a narrow strip. The extra "&"s and
     !important outrank the inline width. */
  ${({ $collapsed }) =>
    $collapsed &&
    css`
      &&& {
        width: 44px !important;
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
  /** The selected search's name, or null when no search is selected. */
  searchName: string | null;
  filters: SearchSettings | null;
  onChange: (filters: SearchSettings) => void;
  collapsed: boolean;
  onToggle: () => void;
}

/**
 * A column on the right edge of the window with the selected search's
 * filters. Drag its left edge to resize it. The width is remembered.
 */
export function FilterBar({
  searchName,
  filters,
  onChange,
  collapsed,
  onToggle,
}: FilterBarProps) {
  const { t } = useI18n();
  const id = useId();
  const [width, setWidth] = useStoredNumber("filterBarWidth", DEFAULT_WIDTH);
  const [resizing, setResizing] = useState(false);
  const clampedWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));

  return (
    <>
      {!collapsed && (
        <ResizeHandle
          side="right"
          width={clampedWidth}
          min={MIN_WIDTH}
          max={MAX_WIDTH}
          defaultWidth={DEFAULT_WIDTH}
          onResize={setWidth}
          dragging={resizing}
          onDraggingChange={setResizing}
          label={t.filterBar.resize}
          controls={id}
        />
      )}
      <Aside
        id={id}
        $collapsed={collapsed}
        $resizing={resizing}
        style={{ width: clampedWidth }}
        aria-label={t.filterBar.title}
      >
        <Header>
          {!collapsed && (
            <Heading>
              <Title>{t.filterBar.title}</Title>
              <Subtitle title={searchName ?? undefined}>
                {searchName ?? t.filterBar.noSearch}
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
                { value: TimeRange.All, label: t.filterBar.allTime },
              ]}
              value={filters.period}
              onChange={(period) => onChange({ ...filters, period })}
            />
            <TextArea
              label={t.filterBar.preference}
              placeholder={t.filterBar.preferencePlaceholder}
              hint={t.filterBar.preferenceHint}
              maxLength={MAX_PREFERENCE_LENGTH}
              value={filters.preference}
              onChange={(preference) => onChange({ ...filters, preference })}
            />
          </>
        )}
      </Aside>
    </>
  );
}
