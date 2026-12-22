import type { Asteroid } from '../types/neo';
import { kmToLunarDistance } from '../utils/physics';

export interface SummaryStatsProps {
  asteroids: Asteroid[];
  isLoading: boolean;
}

interface ComputedSummary {
  totalCount: number;
  hazardousCount: number;
  closestLd: number | null;
  closestName: string | null;
  fastestKmPerSec: number | null;
  fastestName: string | null;
}

function computeSummary(asteroids: Asteroid[]): ComputedSummary {
  let hazardousCount = 0;
  let closestLd: number | null = null;
  let closestName: string | null = null;
  let fastestKmPerSec: number | null = null;
  let fastestName: string | null = null;

  for (const asteroid of asteroids) {
    if (asteroid.is_potentially_hazardous_asteroid) {
      hazardousCount += 1;
    }

    const approach = asteroid.close_approach_data[0];
    if (!approach) {
      continue;
    }

    const missKm = Number.parseFloat(approach.miss_distance.kilometers);
    if (Number.isFinite(missKm) && missKm >= 0) {
      const ld = kmToLunarDistance(missKm);
      if (closestLd === null || ld < closestLd) {
        closestLd = ld;
        closestName = asteroid.name;
      }
    }

    const velocityKmS = Number.parseFloat(
      approach.relative_velocity.kilometers_per_second
    );
    if (Number.isFinite(velocityKmS) && velocityKmS >= 0) {
      if (fastestKmPerSec === null || velocityKmS > fastestKmPerSec) {
        fastestKmPerSec = velocityKmS;
        fastestName = asteroid.name;
      }
    }
  }

  return {
    totalCount: asteroids.length,
    hazardousCount,
    closestLd,
    closestName,
    fastestKmPerSec,
    fastestName,
  };
}

export function SummaryStats({ asteroids, isLoading }: SummaryStatsProps) {
  const summary = computeSummary(asteroids);

  return (
    <section className="telemetry-strip" aria-label="Telemetry Summary">
      <article className="telemetry-cell">
        <div className="telemetry-cell-head">
          <span className="telemetry-index">01</span>
          <span className="telemetry-label">Total Objects</span>
        </div>
        <strong className="telemetry-value">
          {isLoading ? '—' : summary.totalCount}
        </strong>
        <span className="telemetry-meta">Tracked in active window</span>
      </article>

      <article
        className={`telemetry-cell ${
          !isLoading && summary.hazardousCount > 0 ? 'telemetry-cell--danger' : ''
        }`}
      >
        <div className="telemetry-cell-head">
          <span className="telemetry-index">02</span>
          <span className="telemetry-label">Potentially Hazardous</span>
        </div>
        <strong className="telemetry-value">
          {isLoading ? '—' : summary.hazardousCount}
        </strong>
        <span className="telemetry-meta">
          {isLoading
            ? 'Scanning ephemeris...'
            : summary.hazardousCount > 0
              ? 'MOID ≤ 0.05 AU · H ≤ 22'
              : 'None in current window'}
        </span>
      </article>

      <article className="telemetry-cell telemetry-cell--accent">
        <div className="telemetry-cell-head">
          <span className="telemetry-index">03</span>
          <span className="telemetry-label">Closest Approach</span>
        </div>
        <strong className="telemetry-value">
          {isLoading || summary.closestLd === null ? (
            '—'
          ) : (
            <>
              {summary.closestLd.toFixed(2)}
              <span className="telemetry-unit">LD</span>
            </>
          )}
        </strong>
        <span className="telemetry-meta" title={summary.closestName ?? undefined}>
          {isLoading
            ? 'Computing miss distances...'
            : summary.closestName ?? 'No approach data'}
        </span>
      </article>

      <article className="telemetry-cell">
        <div className="telemetry-cell-head">
          <span className="telemetry-index">04</span>
          <span className="telemetry-label">Peak Velocity</span>
        </div>
        <strong className="telemetry-value">
          {isLoading || summary.fastestKmPerSec === null ? (
            '—'
          ) : (
            <>
              {summary.fastestKmPerSec.toFixed(2)}
              <span className="telemetry-unit">km/s</span>
            </>
          )}
        </strong>
        <span className="telemetry-meta" title={summary.fastestName ?? undefined}>
          {isLoading
            ? 'Computing relative speeds...'
            : summary.fastestName ?? 'No velocity data'}
        </span>
      </article>
    </section>
  );
}
