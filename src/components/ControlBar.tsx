export type AsteroidSortOption = 'closest' | 'fastest' | 'largest';

export const MAX_DATE_RANGE_DAYS = 7;

export interface ControlBarProps {
  startDate: string;
  endDate: string;
  hazardousOnly: boolean;
  sortBy: AsteroidSortOption;
  dateWarning: string | null;
  isLoading: boolean;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onHazardousOnlyChange: (value: boolean) => void;
  onSortByChange: (value: AsteroidSortOption) => void;
  onRefresh: () => void;
}

export function ControlBar({
  startDate,
  endDate,
  hazardousOnly,
  sortBy,
  dateWarning,
  isLoading,
  onStartDateChange,
  onEndDateChange,
  onHazardousOnlyChange,
  onSortByChange,
  onRefresh,
}: ControlBarProps) {
  return (
    <section className="control-bar" aria-label="Feed Controls and Filters">
      <div className="control-bar-row">
        <div className="control-group control-group--dates">
          <div className="field">
            <label htmlFor="neo-start-date" className="field-label">
              Start Date
            </label>
            <input
              id="neo-start-date"
              type="date"
              className="input-control"
              value={startDate}
              onChange={(event) => onStartDateChange(event.target.value)}
              disabled={isLoading}
            />
          </div>

          <span className="date-separator" aria-hidden="true">
            →
          </span>

          <div className="field">
            <label htmlFor="neo-end-date" className="field-label">
              End Date <span className="field-hint">(max {MAX_DATE_RANGE_DAYS}d)</span>
            </label>
            <input
              id="neo-end-date"
              type="date"
              className="input-control"
              value={endDate}
              min={startDate}
              onChange={(event) => onEndDateChange(event.target.value)}
              disabled={isLoading}
            />
          </div>
        </div>

        <div className="control-group control-group--filters">
          <div className="field">
            <label htmlFor="neo-sort-select" className="field-label">
              Sort By
            </label>
            <select
              id="neo-sort-select"
              className="input-control select-control"
              value={sortBy}
              onChange={(event) =>
                onSortByChange(event.target.value as AsteroidSortOption)
              }
              disabled={isLoading}
            >
              <option value="closest">Closest Approach</option>
              <option value="fastest">Fastest Velocity</option>
              <option value="largest">Largest Diameter</option>
            </select>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={hazardousOnly}
            className={`toggle-button ${hazardousOnly ? 'toggle-button--active' : ''}`}
            onClick={() => onHazardousOnlyChange(!hazardousOnly)}
            disabled={isLoading}
          >
            <span className="toggle-track" aria-hidden="true">
              <span className="toggle-thumb" />
            </span>
            <span className="toggle-text">Hazardous Only (PHA)</span>
          </button>

          <button
            type="button"
            className="refresh-button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Bypass cache and fetch fresh data from NASA NeoWs"
          >
            {isLoading ? 'Syncing...' : 'Refresh Feed'}
          </button>
        </div>
      </div>

      {dateWarning && (
        <p className="control-warning" role="status">
          {dateWarning}
        </p>
      )}
    </section>
  );
}
