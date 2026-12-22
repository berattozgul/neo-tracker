# NEO Tracker — Real-Time Near-Earth Object Ephemeris & Impact Monitor

A TypeScript-first web application that tracks Near-Earth Objects (NEOs) in real time using the **NASA NeoWs (Near Earth Object Web Service) API**, computes first-order asteroid mass and impact kinetic energy across spectral composition classes, and renders scaled Earth–Moon flyby geometry on a high-DPI HTML5 Canvas.

---

## Key Features

- **Live NASA NeoWs Telemetry**: Fetches close-approach asteroid records for custom date windows (automatically enforcing NASA's 7-day maximum query span).
- **Rate-Limit Resilient Caching & Offline Fallback**: Caches responses in `localStorage` with a 1-hour TTL per date window and gracefully falls back to a bundled dataset (`fallback.json`) on network failures or HTTP `429` rate limits.
- **Ephemeris Filtering & Sorting**: Filter to Potentially Hazardous Asteroids (PHA) only and sort by *Closest Approach*, *Fastest Velocity*, or *Largest Diameter*.
- **Interactive Physics Estimator**: Inspect any asteroid to switch between **C-type**, **S-type**, and **M-type** bulk densities and dynamically recalculate spherical volume, mass (`kg`), kinetic energy (`J`), and Megatons of TNT equivalent.
- **High-DPI Orbital Proximity Radar**: HTML5 Canvas visualization plotting Earth, the Moon's `1 LD` dashed orbit, and the asteroid's closest approach on a shared linear scale with automatic zoom adaptation and crisp `devicePixelRatio` scaling.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI Framework | React 18 |
| Language | TypeScript 5 (strict mode) |
| Build Tool | Vite 6 |
| Visualization | Native HTML5 Canvas API (`ResizeObserver` + `devicePixelRatio`) |
| Data Source | NASA NeoWs REST API (`/neo/rest/v1/feed`) |
| Styling | Vanilla CSS with custom properties (observatory dark console theme) |

---

## Scientific Formulas & Physical Assumptions

All astrodynamics and impact-energy computations live in [`src/utils/physics.ts`](src/utils/physics.ts).

### 1. Bulk Density by Spectral Class

| Spectral Class | Composition | Assumed Bulk Density ($\rho$) |
| --- | --- | --- |
| **C-Type** | Carbonaceous (porous rubble-pile) | `1.3 g/cm³` (`1,300 kg/m³`) |
| **S-Type** | Stony / Silicaceous | `2.7 g/cm³` (`2,700 kg/m³`) |
| **M-Type** | Metallic (Iron–Nickel rich) | `5.3 g/cm³` (`5,300 kg/m³`) |

### 2. Spherical Volume & Mass Estimation

NASA NeoWs reports estimated minimum and maximum diameters derived from absolute magnitude ($H$) using standard albedo bounds. Using the arithmetic mean diameter $d$:

$$d = \frac{d_{\min} + d_{\max}}{2}, \qquad r = \frac{d}{2}$$

$$V = \frac{4}{3}\pi r^3, \qquad m = \rho \cdot V$$

### 3. Kinetic Energy & TNT Equivalent

Converting relative approach velocity from $\text{km/s}$ to $\text{m/s}$ ($v = v_{\text{km/s}} \times 1000$):

$$E_k = \frac{1}{2} m v^2 \quad [\text{J}]$$

$$E_{\text{Mt}} = \frac{E_k}{4.184 \times 10^{15}} \quad [\text{Megatons of TNT}]$$

### 4. Distance Conversion (Lunar Distance)

$$\text{LD} = \frac{d_{\text{km}}}{384{,}400}$$

### Model Assumptions & Limitations

- **Spherical geometry**: Real asteroids are often irregular triaxial ellipsoids or contact binaries; a homogeneous sphere is used as a first-order baseline when radar shape models are unavailable.
- **Mean bulk density**: Class densities reflect macroporosity-adjusted averages rather than zero-porosity mineral grain densities.
- **Pre-entry energy**: $E_k$ represents total pre-atmospheric kinetic energy and does not account for atmospheric ablation, airburst fragmentation, or impact angle.
- **Mean lunar orbit**: $1\text{ LD} = 384{,}400\text{ km}$ is the mean Earth–Moon distance (perigee $\approx 356{,}500\text{ km}$, apogee $\approx 406{,}700\text{ km}$).

---

## Caching & Rate-Limit Architecture

NASA's public `DEMO_KEY` is subject to strict hourly and daily rate limits. To prevent unnecessary API calls and ensure the UI never crashes during outages, [`src/services/nasaApi.ts`](src/services/nasaApi.ts) follows a three-tier resolution flow:

```text
fetchNeoFeed(startDate, endDate)
  │
  ├── 1. Check localStorage cache (key: neo_tracker_feed_v1:<start>_<end>, TTL: 1 hour)
  │      └── Hit & fresh? ──► Return cached feed (source: 'cache', fromCache: true)
  │
  ├── 2. Request NASA NeoWs Feed (VITE_NASA_API_KEY || 'DEMO_KEY')
  │      └── HTTP 200 & valid schema? ──► Persist to localStorage ──► Return live feed (source: 'api')
  │
  └── 3. Catch network error / HTTP 429 / HTTP 4xx-5xx / malformed JSON
         └── Return bundled src/data/fallback.json (source: 'fallback', isFallback: true)
```

When fallback mode activates, the interface displays a non-blocking banner informing the user that offline reference telemetry is shown, alongside a one-click **Retry Live API** action that bypasses the cache.

---

## Project Structure

```text
├── index.html
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── App.tsx                     # Root state, date validation, filter/sort & banners
    ├── main.tsx                    # React entry point
    ├── index.css                   # Observatory dark theme design tokens & styles
    ├── types/
    │   └── neo.ts                  # Strict NASA NeoWs & physics TypeScript interfaces
    ├── services/
    │   └── nasaApi.ts              # Fetch client, localStorage cache & fallback recovery
    ├── utils/
    │   └── physics.ts              # Density profiles, mass, kinetic energy & LD utilities
    ├── data/
    │   └── fallback.json           # Offline NASA NeoWs-compatible fallback dataset
    └── components/
        ├── SummaryStats.tsx        # 4-compartment telemetry strip
        ├── ControlBar.tsx          # Date range (max 7d), PHA switch, sort & refresh
        ├── AsteroidTable.tsx       # Interactive close-approach ephemeris table
        ├── AsteroidModal.tsx       # Object detail modal & live C/S/M physics estimator
        └── OrbitCanvas.tsx         # High-DPI Earth–Moon scale Canvas visualizer
```

---

## Local Setup

### Prerequisites

- **Node.js** `>= 20` (tested on `v22.12.0`)
- **npm** `>= 10`

### Installation & Development

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/<your-repo-name>.git
cd <your-repo-name>

# 2. Install dependencies
npm install

# 3. (Optional) Configure your own NASA API key for higher rate limits
# Get a free key at https://api.nasa.gov/
echo "VITE_NASA_API_KEY=your_nasa_api_key_here" > .env.local

# 4. Start the local development server
npm run dev
```

### Verification Commands

```bash
# Strict TypeScript type-check (no emitted files)
npx tsc --noEmit

# Production bundle build
npm run build

# Preview the production build locally
npm run preview
```

---

## Deploying to GitHub Pages

`vite.config.ts` is pre-configured with `base: './'` so all built assets resolve cleanly under any GitHub Pages repository subpath (`https://<your-username>.github.io/<your-repo-name>/`).

### Option A: Automated Deployment via GitHub Actions (Recommended)

1. Push the repository to GitHub (`main` branch).
2. In your repository on GitHub, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. (Optional) Add your NASA API key under **Settings → Secrets and variables → Actions → Repository secrets** as `VITE_NASA_API_KEY`.
4. Add a workflow file at `.github/workflows/deploy.yml` that runs `npm ci`, `npm run build`, and deploys `dist/` with `actions/upload-pages-artifact` + `actions/deploy-pages`.

### Option B: Manual Branch Deployment (`gh-pages`)

```bash
npm install -D gh-pages
npm run build
npx gh-pages -d dist
```

Then select the `gh-pages` branch under **Settings → Pages**.

---

## License

MIT
