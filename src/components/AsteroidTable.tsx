import type { Asteroid } from '../types/neo';
import { calculateMeanDiameterMeters, kmToLunarDistance } from '../utils/physics';

export interface AsteroidTableProps {
  asteroids: Asteroid[];
  totalUnfilteredCount: number;
  hazardousOnly: boolean;
  isLoading: boolean;
  selectedAsteroidId?: string | null;
  onSelectAsteroid: (asteroid: Asteroid) => void;
  onResetFilters?: () => void;
}

const numberFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

function formatMeters(value: number): string {
  return `${numberFormatter.format(Math.round(value))} m`;
}

function formatKilometers(value: number): string {
  return `${numberFormatter.format(Math.round(value))} km`;
}

export function AsteroidTable({
  asteroids,
  totalUnfilteredCount,
  hazardousOnly,
  isLoading,
  selectedAsteroidId,
  onSelectAsteroid,
  onResetFilters,
}: AsteroidTableProps) {
  if (isLoading) {
    return (
      <section className="panel" aria-label="Asteroid Catalog" aria-busy="true">
        <div className="panel-header">
          <h2 className="panel-title">Close Approach Catalog</h2>
          <span className="panel-tag">LOADING TELEMETRY</span>
        </div>
        <div className="loading-state">
          <div className="radar-spinner" aria-hidden="true" />
          <strong>Acquiring NASA NeoWs Telemetry...</strong>
          <p>Fetching close-approach trajectories and computing distance metrics.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="panel" aria-label="Asteroid Catalog">
      <div className="panel-header">
        <div className="panel-title-group">
          <h2 className="panel-title">Close Approach Catalog</h2>
          <span className="panel-subtitle">
            Showing {asteroids.length} of {totalUnfilteredCount} tracked objects
          </span>
        </div>
        <span className="panel-tag">
          {hazardousOnly ? 'PHA FILTER ACTIVE' : 'ALL OBJECTS'}
        </span>
      </div>

      {asteroids.length === 0 ? (
        <div className="empty-state">
          <strong>No matching asteroids found</strong>
          <p>
            {hazardousOnly
              ? 'No Potentially Hazardous Asteroids (PHA) were recorded in this date window.'
              : 'No close-approach events were returned for the selected date range.'}
          </p>
          {hazardousOnly && onResetFilters && (
            <button
              type="button"
              className="secondary-button"
              onClick={onResetFilters}
            >
              Show All Asteroids
            </button>
          )}
        </div>
      ) : (
        <div className="table-scroll">
          <table className="neo-table">
            <thead>
              <tr>
                <th scope="col">Object / Approach</th>
                <th scope="col" className="align-right">
                  Est. Diameter (m)
                </th>
                <th scope="col" className="align-right">
                  Velocity (km/s)
                </th>
                <th scope="col" className="align-right">
                  Miss Distance (LD / km)
                </th>
                <th scope="col" className="align-right">
                  Hazard Status
                </th>
              </tr>
            </thead>
            <tbody>
              {asteroids.map((asteroid) => {
                const approach = asteroid.close_approach_data[0];
                const { estimated_diameter_min, estimated_diameter_max } =
                  asteroid.estimated_diameter.meters;
                const meanDiameter = calculateMeanDiameterMeters(
                  estimated_diameter_min,
                  estimated_diameter_max
                );

                const velocityKmS = approach
                  ? Number.parseFloat(
                      approach.relative_velocity.kilometers_per_second
                    )
                  : Number.NaN;
                const missDistanceKm = approach
                  ? Number.parseFloat(approach.miss_distance.kilometers)
                  : Number.NaN;
                const missDistanceLd = Number.isFinite(missDistanceKm)
                  ? kmToLunarDistance(missDistanceKm)
                  : Number.NaN;

                const isHazardous = asteroid.is_potentially_hazardous_asteroid;
                const isSelected = selectedAsteroidId === asteroid.id;

                return (
                  <tr
                    key={`${asteroid.id}-${approach?.epoch_date_close_approach ?? 'na'}`}
                    className={`neo-row--interactive ${
                      isHazardous ? 'neo-row--hazardous' : ''
                    } ${isSelected ? 'neo-row--selected' : ''}`}
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect physics and telemetry for ${asteroid.name}`}
                    onClick={() => onSelectAsteroid(asteroid)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelectAsteroid(asteroid);
                      }
                    }}
                  >
                    <td>
                      <div className="object-cell">
                        <div className="object-name-row">
                          <span className="object-name">{asteroid.name}</span>
                          {asteroid.is_sentry_object && (
                            <span
                              className="sentry-chip"
                              title="Monitored by NASA JPL Sentry"
                            >
                              SENTRY
                            </span>
                          )}
                        </div>
                        <span className="object-sub">
                          {approach?.close_approach_date_full ??
                            approach?.close_approach_date ??
                            'Date unavailable'}{' '}
                          UTC · H {asteroid.absolute_magnitude_h.toFixed(2)} · Click to
                          inspect
                        </span>
                      </div>
                    </td>

                    <td className="align-right mono-cell">
                      <div className="cell-primary">{formatMeters(meanDiameter)}</div>
                      <div className="cell-sub">
                        {formatMeters(estimated_diameter_min)} –{' '}
                        {formatMeters(estimated_diameter_max)}
                      </div>
                    </td>

                    <td className="align-right mono-cell">
                      <div className="cell-primary">
                        {Number.isFinite(velocityKmS)
                          ? `${velocityKmS.toFixed(2)} km/s`
                          : '—'}
                      </div>
                      <div className="cell-sub">
                        {Number.isFinite(velocityKmS)
                          ? `${numberFormatter.format(Math.round(velocityKmS * 3600))} km/h`
                          : 'N/A'}
                      </div>
                    </td>

                    <td className="align-right mono-cell">
                      <div className="cell-primary cell-primary--cyan">
                        {Number.isFinite(missDistanceLd)
                          ? `${missDistanceLd.toFixed(2)} LD`
                          : '—'}
                      </div>
                      <div className="cell-sub">
                        {Number.isFinite(missDistanceKm)
                          ? formatKilometers(missDistanceKm)
                          : 'N/A'}
                      </div>
                    </td>

                    <td className="align-right">
                      <span
                        className={`hazard-badge ${
                          isHazardous
                            ? 'hazard-badge--danger'
                            : 'hazard-badge--safe'
                        }`}
                      >
                        <span className="hazard-dot" aria-hidden="true" />
                        {isHazardous ? 'HAZARDOUS' : 'NOMINAL'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
