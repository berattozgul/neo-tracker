import { useCallback, useEffect, useMemo, useState } from 'react';
import { AsteroidModal } from './components/AsteroidModal';
import { AsteroidTable } from './components/AsteroidTable';
import {
  ControlBar,
  MAX_DATE_RANGE_DAYS,
  type AsteroidSortOption,
} from './components/ControlBar';
import { SummaryStats } from './components/SummaryStats';
import {
  fetchNeoFeed,
  formatDateToIso,
  type NeoDataSource,
} from './services/nasaApi';
import type { Asteroid } from './types/neo';
import { calculateMeanDiameterMeters } from './utils/physics';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtc(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1));
}

function addDaysIso(isoDate: string, days: number): string {
  const date = parseIsoDateUtc(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function diffDaysIso(startIso: string, endIso: string): number {
  const startMs = parseIsoDateUtc(startIso).getTime();
  const endMs = parseIsoDateUtc(endIso).getTime();
  return Math.round((endMs - startMs) / MS_PER_DAY);
}

function getDefaultDateWindow(): { start: string; end: string } {
  const today = formatDateToIso(new Date());
  return {
    start: today,
    end: addDaysIso(today, 2),
  };
}

function getApproachMissKm(asteroid: Asteroid): number {
  const raw = asteroid.close_approach_data[0]?.miss_distance.kilometers;
  const parsed = raw ? Number.parseFloat(raw) : Number.POSITIVE_INFINITY;
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
}

function getApproachVelocityKmS(asteroid: Asteroid): number {
  const raw =
    asteroid.close_approach_data[0]?.relative_velocity.kilometers_per_second;
  const parsed = raw ? Number.parseFloat(raw) : -1;
  return Number.isFinite(parsed) ? parsed : -1;
}

function getMeanDiameter(asteroid: Asteroid): number {
  const { estimated_diameter_min, estimated_diameter_max } =
    asteroid.estimated_diameter.meters;
  return calculateMeanDiameterMeters(
    estimated_diameter_min,
    estimated_diameter_max
  );
}

export function App() {
  const defaultWindow = useMemo(() => getDefaultDateWindow(), []);

  const [startDate, setStartDate] = useState<string>(defaultWindow.start);
  const [endDate, setEndDate] = useState<string>(defaultWindow.end);
  const [dateWarning, setDateWarning] = useState<string | null>(null);

  const [hazardousOnly, setHazardousOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<AsteroidSortOption>('closest');

  const [asteroids, setAsteroids] = useState<Asteroid[]>([]);
  const [selectedAsteroid, setSelectedAsteroid] = useState<Asteroid | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState<boolean>(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<NeoDataSource>('api');
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);

  const loadFeed = useCallback(
    async (
      rangeStart: string,
      rangeEnd: string,
      bypassCache: boolean,
      signal?: AbortSignal
    ) => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const result = await fetchNeoFeed(rangeStart, rangeEnd, {
          bypassCache,
          signal,
        });

        if (signal?.aborted) {
          return;
        }

        setAsteroids(result.asteroids);
        setIsFallback(result.isFallback);
        setFallbackReason(result.errorMessage ?? null);
        setDataSource(result.source);
        setFetchedAt(result.fetchedAt);
      } catch (error) {
        if (signal?.aborted) {
          return;
        }

        const message =
          error instanceof Error
            ? error.message
            : 'Unexpected error while loading Near-Earth Object telemetry.';
        setErrorMessage(message);
        setAsteroids([]);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    const bypassCache = refreshNonce > 0;
    void loadFeed(startDate, endDate, bypassCache, controller.signal);

    return () => {
      controller.abort();
    };
  }, [startDate, endDate, refreshNonce, loadFeed]);

  const handleStartDateChange = (nextStart: string) => {
    if (!nextStart) {
      return;
    }

    setStartDate(nextStart);
    const span = diffDaysIso(nextStart, endDate);

    if (span < 0) {
      setEndDate(nextStart);
      setDateWarning('End date was adjusted to match the new start date.');
    } else if (span > MAX_DATE_RANGE_DAYS) {
      setEndDate(addDaysIso(nextStart, MAX_DATE_RANGE_DAYS));
      setDateWarning(
        `NASA NeoWs API allows a maximum ${MAX_DATE_RANGE_DAYS}-day window. End date was clamped automatically.`
      );
    } else {
      setDateWarning(null);
    }
  };

  const handleEndDateChange = (nextEnd: string) => {
    if (!nextEnd) {
      return;
    }

    const span = diffDaysIso(startDate, nextEnd);

    if (span < 0) {
      setEndDate(startDate);
      setDateWarning('End date cannot be earlier than start date.');
    } else if (span > MAX_DATE_RANGE_DAYS) {
      setEndDate(addDaysIso(startDate, MAX_DATE_RANGE_DAYS));
      setDateWarning(
        `NASA NeoWs API allows a maximum ${MAX_DATE_RANGE_DAYS}-day window. End date was clamped automatically.`
      );
    } else {
      setEndDate(nextEnd);
      setDateWarning(null);
    }
  };

  const handleManualRefresh = () => {
    setRefreshNonce((prev) => prev + 1);
  };

  const filteredAndSortedAsteroids = useMemo(() => {
    const filtered = hazardousOnly
      ? asteroids.filter((item) => item.is_potentially_hazardous_asteroid)
      : asteroids;

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'closest':
          return getApproachMissKm(a) - getApproachMissKm(b);
        case 'fastest':
          return getApproachVelocityKmS(b) - getApproachVelocityKmS(a);
        case 'largest':
          return getMeanDiameter(b) - getMeanDiameter(a);
        default:
          return 0;
      }
    });
  }, [asteroids, hazardousOnly, sortBy]);

  const statusTone = isLoading
    ? 'status-indicator--syncing'
    : isFallback
      ? 'status-indicator--warning'
      : 'status-indicator--live';

  const statusLabel = isLoading
    ? 'Syncing Feed'
    : dataSource === 'fallback'
      ? 'Offline Fallback'
      : dataSource === 'cache'
        ? 'Cached Feed'
        : 'Live NASA Feed';

  return (
    <div className="app-shell">
      <header className="masthead">
        <div className="masthead-brand">
          <svg
            className="masthead-mark"
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="14" cy="14" r="11" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="3 3" />
            <circle cx="14" cy="14" r="3" fill="currentColor" />
            <circle cx="21.5" cy="8.5" r="2" fill="#e2a03f" />
            <line x1="14" y1="1" x2="14" y2="5" stroke="currentColor" strokeOpacity="0.45" />
            <line x1="14" y1="23" x2="14" y2="27" stroke="currentColor" strokeOpacity="0.45" />
            <line x1="1" y1="14" x2="5" y2="14" stroke="currentColor" strokeOpacity="0.45" />
            <line x1="23" y1="14" x2="27" y2="14" stroke="currentColor" strokeOpacity="0.45" />
          </svg>
          <div>
            <div className="masthead-title-row">
              <h1 className="masthead-title">NEO Tracker</h1>
              <span className="masthead-code">JPL / NeoWs v1</span>
            </div>
            <p className="masthead-subtitle">
              Near-Earth Object Ephemeris &amp; Close-Approach Physics Monitor
            </p>
          </div>
        </div>

        <div className="masthead-meta">
          <div className={`status-indicator ${statusTone}`}>
            <span className="status-dot" aria-hidden="true" />
            <span>{statusLabel}</span>
          </div>
          <span className="masthead-divider" aria-hidden="true">
            /
          </span>
          <span className="window-readout">
            {startDate} — {endDate}
          </span>
        </div>
      </header>

      {errorMessage && (
        <div className="alert-banner alert-banner--error" role="alert">
          <div className="alert-content">
            <strong>Telemetry Acquisition Failed</strong>
            <p>{errorMessage}</p>
          </div>
          <button
            type="button"
            className="alert-action"
            onClick={handleManualRefresh}
            disabled={isLoading}
          >
            Retry
          </button>
        </div>
      )}

      {isFallback && !errorMessage && (
        <div className="alert-banner alert-banner--warning" role="status">
          <div className="alert-content">
            <strong>Offline Fallback Dataset Active</strong>
            <p>
              {fallbackReason
                ? `${fallbackReason} Showing bundled reference NEO records.`
                : 'Unable to reach NASA NeoWs API. Showing bundled reference NEO records.'}
            </p>
          </div>
          <button
            type="button"
            className="alert-action"
            onClick={handleManualRefresh}
            disabled={isLoading}
          >
            Retry Live API
          </button>
        </div>
      )}

      <main className="observatory-stack">
        <SummaryStats asteroids={asteroids} isLoading={isLoading} />

        <ControlBar
          startDate={startDate}
          endDate={endDate}
          hazardousOnly={hazardousOnly}
          sortBy={sortBy}
          dateWarning={dateWarning}
          isLoading={isLoading}
          onStartDateChange={handleStartDateChange}
          onEndDateChange={handleEndDateChange}
          onHazardousOnlyChange={setHazardousOnly}
          onSortByChange={setSortBy}
          onRefresh={handleManualRefresh}
        />

        <AsteroidTable
          asteroids={filteredAndSortedAsteroids}
          totalUnfilteredCount={asteroids.length}
          hazardousOnly={hazardousOnly}
          sortBy={sortBy}
          isLoading={isLoading}
          selectedAsteroidId={selectedAsteroid?.id ?? null}
          onSelectAsteroid={setSelectedAsteroid}
          onResetFilters={() => setHazardousOnly(false)}
        />
      </main>

      <AsteroidModal
        asteroid={selectedAsteroid}
        onClose={() => setSelectedAsteroid(null)}
      />

      <footer className="observatory-footer">
        <span>Data source: NASA NeoWs REST API (/neo/rest/v1/feed)</span>
        <span>
          {fetchedAt
            ? `Last sync ${new Date(fetchedAt).toLocaleString('en-US', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}`
            : 'Awaiting telemetry sync'}
        </span>
      </footer>
    </div>
  );
}

export default App;
