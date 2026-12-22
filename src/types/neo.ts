/**
 * NASA NeoWs API (https://api.nasa.gov/neo/rest/v1/feed)
 * Type definitions for the Real-Time Asteroid Tracking System (NEO Tracker).
 */

/**
 * Asteroid spectral/composition classes:
 * - 'C': Carbonaceous — most common (~75%), low density (~1.38–1.7 g/cm³)
 * - 'S': Stony / Silicaceous — medium density (~2.7 g/cm³)
 * - 'M': Metallic (Iron-Nickel) — high density (~5.3–7.8 g/cm³)
 */
export type AsteroidCompositionType = 'C' | 'S' | 'M';

/**
 * Physical assumptions and UI profile for each composition class.
 */
export interface CompositionProfile {
  type: AsteroidCompositionType;
  label: string;
  description: string;
  /** Mean density (kg/m³) */
  densityKgPerM3: number;
  /** Typical geometric albedo range */
  albedoRange: [number, number];
}

/**
 * Estimated minimum and maximum diameter range for a given unit of measure.
 */
export interface DiameterRange {
  estimated_diameter_min: number;
  estimated_diameter_max: number;
}

/**
 * Estimated diameter data returned by the NASA NeoWs API across units.
 */
export interface EstimatedDiameter {
  kilometers: DiameterRange;
  meters: DiameterRange;
  miles: DiameterRange;
  feet: DiameterRange;
}

/**
 * Asteroid velocity relative to Earth.
 * Note: The NASA NeoWs API returns numeric velocity values as strings.
 */
export interface RelativeVelocity {
  kilometers_per_second: string;
  kilometers_per_hour: string;
  miles_per_hour: string;
}

/**
 * Miss distance at the moment of closest approach.
 * Note: The NASA NeoWs API returns distance values as strings.
 */
export interface MissDistance {
  /** Astronomical Units (AU) */
  astronomical: string;
  /** Lunar Distances (LD) */
  lunar: string;
  /** Kilometers (km) */
  kilometers: string;
  /** Miles (mi) */
  miles: string;
}

/**
 * A single close-approach event record.
 */
export interface CloseApproachData {
  /** ISO date format: YYYY-MM-DD */
  close_approach_date: string;
  /** Full date and time (UTC), e.g. "2026-Dec-22 14:32" */
  close_approach_date_full?: string;
  /** Unix epoch timestamp (milliseconds) */
  epoch_date_close_approach: number;
  /** Relative velocity values */
  relative_velocity: RelativeVelocity;
  /** Miss distance values */
  miss_distance: MissDistance;
  /** Reference orbiting body (typically "Earth") */
  orbiting_body: string;
}

/**
 * NASA NeoWs API resource link metadata.
 */
export interface ResourceLinks {
  self: string;
}

/**
 * Pagination links for the NASA NeoWs Feed response.
 */
export interface NeoFeedLinks extends ResourceLinks {
  next?: string;
  previous?: string;
  prev?: string;
}

/**
 * Primary Near-Earth Object (Asteroid) interface returned by the NASA NeoWs API.
 */
export interface Asteroid {
  links: ResourceLinks;
  id: string;
  neo_reference_id: string;
  name: string;
  designation?: string;
  nasa_jpl_url: string;
  /** Absolute magnitude (H value — lower values indicate brighter/larger bodies) */
  absolute_magnitude_h: number;
  /** Estimated min/max diameter across measurement units */
  estimated_diameter: EstimatedDiameter;
  /** Potentially Hazardous Asteroid (PHA) flag */
  is_potentially_hazardous_asteroid: boolean;
  /** List of close-approach events */
  close_approach_data: CloseApproachData[];
  /** Whether the object is monitored by NASA JPL Sentry impact monitoring */
  is_sentry_object: boolean;
}

/**
 * Top-level JSON response schema for the NASA NeoWs `/neo/rest/v1/feed` endpoint.
 */
export interface NeoFeedResponse {
  links: NeoFeedLinks;
  element_count: number;
  /** Asteroid arrays grouped by YYYY-MM-DD date keys */
  near_earth_objects: Record<string, Asteroid[]>;
}

/**
 * Derived hazard/risk classification.
 */
export type RiskLevel = 'low' | 'moderate' | 'elevated' | 'high';

/**
 * Derived physical and impact-energy metrics calculated for an asteroid.
 */
export interface AsteroidPhysicsMetrics {
  /** Assumed or selected composition class used for calculation */
  compositionType: AsteroidCompositionType;
  /** Density used (kg/m³) */
  densityKgPerM3: number;
  /** Mean diameter (meters) */
  meanDiameterMeters: number;
  /** Mean radius (meters) */
  radiusMeters: number;
  /** Estimated volume using spherical approximation (m³) */
  volumeM3: number;
  /** Estimated mass (kg) */
  estimatedMassKg: number;
  /** Relative velocity (km/s) */
  velocityKmPerSec: number;
  /** Relative velocity (m/s) */
  velocityMetersPerSec: number;
  /** Closest-approach miss distance (km) */
  missDistanceKm: number;
  /** Closest-approach miss distance (Lunar Distances / LD) */
  missDistanceLunar: number;
  /** Closest-approach miss distance (Astronomical Units / AU) */
  missDistanceAu: number;
  /** Kinetic energy: E = 1/2 * m * v² (Joules) */
  kineticEnergyJoules: number;
  /** TNT equivalent energy (Megatons of TNT) */
  tntEquivalentMegatons: number;
  /** Estimated risk level */
  riskLevel: RiskLevel;
}

/**
 * Asteroid model enriched with composition class and computed physics metrics.
 */
export interface EnrichedAsteroid extends Asteroid {
  compositionType: AsteroidCompositionType;
  primaryApproach: CloseApproachData | null;
  physics: AsteroidPhysicsMetrics;
}
