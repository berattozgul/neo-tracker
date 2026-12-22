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
    <section className="stats-grid" aria-label="Telemetry Summary">
      <article className="stat-card">
        <span className="stat-label">Total Asteroids</span>
        <strong className="stat-value">
          {isLoading ? '—' : summary.totalCount}
        </strong>
        <span className="stat-meta">Tracked in selected window</span>
      </article>

      <article
        className={`stat-card ${
          !isLoading && summary.hazardousCount > 0 ? 'stat-card--danger' : ''
        }`}
      >
        <span className="stat-label">Potentially Hazardous</span>
        <strong className="stat-value">
          {isLoading ? '—' : summary.hazardousCount}
        </strong>
        <span className="stat-meta">
          {isLoading
            ? 'Scanning catalog...'
            : summary.hazardousCount > 0
              ? 'PHA threshold exceeded'
              : 'No PHA objects detected'}
        </span>
      </article>

      <article className="stat-card stat-card--cyan">
        <span className="stat-label">Closest Approach</span>
        <strong className="stat-value">
          {isLoading || summary.closestLd === null
            ? '—'
            : `${summary.closestLd.toFixed(2)} LD`}
        </strong>
        <span className="stat-meta" title={summary.closestName ?? undefined}>
          {isLoading
            ? 'Computing lunar distances...'
            : summary.closestName ?? 'No approach data'}
        </span>
      </article>

      <article className="stat-card stat-card--amber">
        <span className="stat-label">Fastest Velocity</span>
        <strong className="stat-value">
          {isLoading || summary.fastestKmPerSec === null
            ? '—'
            : `${summary.fastestKmPerSec.toFixed(2)} km/s`}
        </strong>
        <span className="stat-meta" title={summary.fastestName ?? undefined}>
          {isLoading
            ? 'Computing relative speeds...'
            : summary.fastestName ?? 'No velocity data'}
        </span>
      </article>
    </section>
  );
}
