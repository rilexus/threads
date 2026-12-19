import { RightPanel } from "./RightPanel";
import { SearchFilter, TimeRange } from "../../../shared/search";
import { MAX_PREFERENCE_LENGTH, type SearchSettings } from "../../../shared/searches";
import { SegmentedControl } from "./SegmentedControl";
import { TextArea } from "./TextArea";
import { TextField } from "./TextField";
import { useI18n } from "../i18n";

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

  return (
    <RightPanel
      title={t.filterBar.title}
      subtitle={searchName ?? t.filterBar.noSearch}
      widthKey="filterBarWidth"
      collapsed={collapsed}
      onToggle={onToggle}
      showLabel={t.filterBar.show}
      hideLabel={t.filterBar.hide}
      resizeLabel={t.filterBar.resize}
    >
      {filters && (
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
    </RightPanel>
  );
}
