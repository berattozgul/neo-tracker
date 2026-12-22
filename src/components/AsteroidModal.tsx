import { useEffect, useMemo, useState } from 'react';
import type { Asteroid, AsteroidCompositionType } from '../types/neo';
import {
  ASTEROID_DENSITY_G_CM3,
  COMPOSITION_PROFILES,
  calculateAsteroidPhysicsMetrics,
} from '../utils/physics';
import { OrbitCanvas } from './OrbitCanvas';

export interface AsteroidModalProps {
  asteroid: Asteroid | null;
  onClose: () => void;
}

const COMPOSITION_ORDER: ReadonlyArray<AsteroidCompositionType> = ['C', 'S', 'M'];

const intFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

function formatScientific(value: number, fractionDigits = 2): string {
  if (!Number.isFinite(value) || value === 0) {
    return '0';
  }
  return value.toExponential(fractionDigits);
}

function formatMegatons(megatons: number): string {
  if (!Number.isFinite(megatons)) {
    return '—';
  }
  if (megatons === 0) {
    return '0 Mt TNT';
  }
  if (megatons < 0.001) {
    return `${(megatons * 1_000_000).toFixed(1)} t TNT`;
  }
  if (megatons < 1) {
    return `${(megatons * 1_000).toFixed(2)} kt TNT`;
  }
  if (megatons >= 10_000) {
    return `${megatons.toExponential(2)} Mt TNT`;
  }
  return `${megatons.toLocaleString('en-US', { maximumFractionDigits: 2 })} Mt TNT`;
}

export function AsteroidModal({ asteroid, onClose }: AsteroidModalProps) {
  const [composition, setComposition] = useState<AsteroidCompositionType>('S');

  // Reset composition to default S-type whenever a different asteroid is opened.
  useEffect(() => {
    if (asteroid) {
      setComposition('S');
    }
  }, [asteroid?.id]);

  // Handle Escape key and lock body scroll while modal is open.
  useEffect(() => {
    if (!asteroid) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [asteroid, onClose]);

  const physics = useMemo(() => {
    if (!asteroid) {
      return null;
    }
    return calculateAsteroidPhysicsMetrics(asteroid, composition);
  }, [asteroid, composition]);

  if (!asteroid || !physics) {
    return null;
  }

  const approach = asteroid.close_approach_data[0] ?? null;
  const activeProfile = COMPOSITION_PROFILES[composition];
  const { estimated_diameter_min, estimated_diameter_max } =
    asteroid.estimated_diameter.meters;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="asteroid-modal-title"
      >
        <header className="modal-header">
          <div className="modal-title-block">
            <div className="modal-badges">
              <span
                className={`hazard-badge ${
                  asteroid.is_potentially_hazardous_asteroid
                    ? 'hazard-badge--danger'
                    : 'hazard-badge--safe'
                }`}
              >
                <span className="hazard-dot" aria-hidden="true" />
                {asteroid.is_potentially_hazardous_asteroid
                  ? 'POTENTIALLY HAZARDOUS'
                  : 'NOMINAL FLYBY'}
              </span>
              {asteroid.is_sentry_object && (
                <span className="sentry-chip">NASA JPL SENTRY</span>
              )}
              <span className="modal-id-chip">NEO ID {asteroid.neo_reference_id}</span>
            </div>
            <h2 id="asteroid-modal-title" className="modal-title">
              {asteroid.name}
            </h2>
          </div>

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close asteroid details modal"
          >
            ✕
          </button>
        </header>

        <div className="modal-body">
          <section className="modal-section" aria-label="Core Orbital Telemetry">
            <div className="modal-section-header">
              <h3 className="modal-section-title">Core Telemetry</h3>
              <a
                href={asteroid.nasa_jpl_url}
                target="_blank"
                rel="noreferrer"
                className="jpl-link-button"
              >
                Open in NASA JPL SBDB ↗
              </a>
            </div>

            <dl className="telemetry-kv-grid">
              <div className="telemetry-kv">
                <dt>Absolute Magnitude (H)</dt>
                <dd>{asteroid.absolute_magnitude_h.toFixed(2)} H</dd>
              </div>
              <div className="telemetry-kv">
                <dt>Close Approach (UTC)</dt>
                <dd>
                  {approach?.close_approach_date_full ??
                    approach?.close_approach_date ??
                    'Unavailable'}
                </dd>
              </div>
              <div className="telemetry-kv">
                <dt>Estimated Diameter</dt>
                <dd>
                  {intFormatter.format(Math.round(physics.meanDiameterMeters))} m
                  <span className="kv-sub">
                    ({intFormatter.format(Math.round(estimated_diameter_min))}–
                    {intFormatter.format(Math.round(estimated_diameter_max))} m)
                  </span>
                </dd>
              </div>
              <div className="telemetry-kv">
                <dt>Relative Velocity</dt>
                <dd>
                  {physics.velocityKmPerSec.toFixed(2)} km/s
                  <span className="kv-sub">
                    ({intFormatter.format(Math.round(physics.velocityMetersPerSec))} m/s)
                  </span>
                </dd>
              </div>
              <div className="telemetry-kv">
                <dt>Miss Distance</dt>
                <dd className="kv-cyan">
                  {physics.missDistanceLunar.toFixed(2)} LD
                  <span className="kv-sub">
                    ({intFormatter.format(Math.round(physics.missDistanceKm))} km ·{' '}
                    {physics.missDistanceAu.toFixed(4)} AU)
                  </span>
                </dd>
              </div>
              <div className="telemetry-kv">
                <dt>Orbiting Body</dt>
                <dd>{approach?.orbiting_body ?? 'Earth'}</dd>
              </div>
            </dl>
          </section>

          <section
            className="modal-section"
            aria-label="Earth-Moon Proximity Visualization"
          >
            <div className="modal-section-header">
              <h3 className="modal-section-title">
                Closest Approach Radar (Earth–Moon Scale)
              </h3>
              <span className="panel-tag">
                {physics.missDistanceLunar.toFixed(2)} LD
              </span>
            </div>

            <OrbitCanvas
              asteroidName={asteroid.name}
              missDistanceLunar={physics.missDistanceLunar}
              missDistanceKm={physics.missDistanceKm}
              velocityKmPerSec={physics.velocityKmPerSec}
              isHazardous={asteroid.is_potentially_hazardous_asteroid}
            />
          </section>

          <section
            className="modal-section"
            aria-label="Composition and Impact Energy Simulator"
          >
            <div className="modal-section-header">
              <h3 className="modal-section-title">
                Composition &amp; Impact Physics Estimator
              </h3>
              <span className={`risk-chip risk-chip--${physics.riskLevel}`}>
                RISK: {physics.riskLevel.toUpperCase()}
              </span>
            </div>

            <div
              className="composition-selector"
              role="radiogroup"
              aria-label="Select asteroid composition class"
            >
              {COMPOSITION_ORDER.map((type) => {
                const profile = COMPOSITION_PROFILES[type];
                const isSelected = composition === type;
                return (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-type={type}
                    className={`composition-option ${
                      isSelected ? 'composition-option--active' : ''
                    }`}
                    onClick={() => setComposition(type)}
                  >
                    <span className="composition-option-top">
                      <strong>{type}-Type</strong>
                      <span className="composition-density">
                        {ASTEROID_DENSITY_G_CM3[type].toFixed(1)} g/cm³
                      </span>
                    </span>
                    <span className="composition-option-label">
                      {profile.label.replace(/^[CSM]-Type\s*\(|\)$/g, '')}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="composition-description">{activeProfile.description}</p>

            <div className="physics-metrics-grid">
              <article className="physics-card">
                <span className="physics-card-label">Estimated Mass</span>
                <strong className="physics-card-value">
                  {formatScientific(physics.estimatedMassKg, 2)} kg
                </strong>
                <span className="physics-card-meta">
                  Volume: {formatScientific(physics.volumeM3, 2)} m³ · Density:{' '}
                  {intFormatter.format(physics.densityKgPerM3)} kg/m³
                </span>
              </article>

              <article className="physics-card physics-card--energy">
                <span className="physics-card-label">Impact Kinetic Energy</span>
                <strong className="physics-card-value">
                  {formatMegatons(physics.tntEquivalentMegatons)}
                </strong>
                <span className="physics-card-meta">
                  {formatScientific(physics.kineticEnergyJoules, 2)} J (
                  {physics.tntEquivalentMegatons.toFixed(3)} Mt TNT)
                </span>
              </article>
            </div>

            <p className="physics-disclaimer" role="note">
              These values are estimates based on spherical geometry and mean density
              assumptions.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
