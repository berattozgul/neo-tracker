import type { AsteroidCompositionType } from './types/neo';

const COMPOSITION_CLASSES: ReadonlyArray<{
  type: AsteroidCompositionType;
  label: string;
}> = [
  { type: 'C', label: 'C-Type (Carbonaceous)' },
  { type: 'S', label: 'S-Type (Stony)' },
  { type: 'M', label: 'M-Type (Metallic)' },
];

export function App() {
  return (
    <div className="app-shell">
      <header className="observatory-header">
        <div className="brand-group">
          <div className="brand-emblem" aria-hidden="true">
            NEO
          </div>
          <div>
            <h1 className="brand-title">NEO Tracker</h1>
            <p className="brand-subtitle">
              Real-Time Near-Earth Object Tracking System
            </p>
          </div>
        </div>

        <div className="telemetry-meta">
          <span className="status-pill">
            <span className="status-dot" aria-hidden="true" />
            SYSTEM READY
          </span>
          <span className="mono-badge">NASA NeoWs v1</span>
        </div>
      </header>

      <main className="observatory-main">
        <section className="panel panel-wide" aria-label="Close Approach Radar">
          <div className="panel-header">
            <h2 className="panel-title">Close Approach Radar &amp; Orbit View</h2>
            <span className="panel-tag">STEP 1 SHELL</span>
          </div>
          <div className="panel-placeholder">
            <strong>Observatory Telemetry Workspace</strong>
            <p>
              The NASA NeoWs data service and orbital visualization components will be
              connected to this panel in upcoming steps.
            </p>
          </div>
        </section>

        <aside className="panel panel-side" aria-label="Physics and Composition Analysis">
          <div className="panel-header">
            <h2 className="panel-title">Physics &amp; Impact Metrics</h2>
            <span className="panel-tag">TYPES READY</span>
          </div>
          <div className="panel-placeholder">
            <strong>Composition Classes</strong>
            <p>
              Type definitions for mass, kinetic energy, and TNT equivalent calculations
              are configured.
            </p>
            <div className="composition-legend">
              {COMPOSITION_CLASSES.map((item) => (
                <span key={item.type} className="comp-chip" data-type={item.type}>
                  {item.label}
                </span>
              ))}
            </div>
          </div>
        </aside>

        <section className="panel panel-full" aria-label="Asteroid Feed">
          <div className="panel-header">
            <h2 className="panel-title">Close Approach Catalog</h2>
            <span className="panel-tag">STANDBY</span>
          </div>
          <div className="panel-placeholder">
            <strong>Awaiting Asteroid Feed Connection</strong>
            <p>
              In the next step, NASA NeoWs feed data will be fetched via{' '}
              <code>src/services/</code> and enriched with physics metrics in{' '}
              <code>src/utils/</code>.
            </p>
          </div>
        </section>
      </main>

      <footer className="observatory-footer">
        <span>Source: NASA NeoWs API (/neo/rest/v1/feed)</span>
        <span>Stack: React + TypeScript + Vite</span>
      </footer>
    </div>
  );
}

export default App;
