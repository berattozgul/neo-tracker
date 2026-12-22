import type {
  Asteroid,
  AsteroidCompositionType,
  AsteroidPhysicsMetrics,
  CompositionProfile,
  RiskLevel,
} from '../types/neo';

/**
 * Physical & Astronomical Constants
 *
 * Assumptions:
 * 1. Mean Earth-Moon distance (1 Lunar Distance, LD) is approximated as 384,400 km
 *    (semi-major axis of the lunar orbit; instantaneous distance varies between
 *    ~356,500 km at perigee and ~406,700 km at apogee).
 * 2. 1 Megaton of TNT is standardized at 4.184e15 Joules (10^15 thermochemical calories).
 * 3. Bulk densities represent average macroporosity-adjusted asteroid values rather than
 *    zero-porosity grain densities, accounting for rubble-pile internal structures.
 */

/** Mean Earth-Moon distance in kilometers (1 LD ≈ 384,400 km). */
export const LUNAR_DISTANCE_KM = 384_400;

/** Exact IAU 2012 Astronomical Unit in kilometers. */
export const AU_IN_KM = 149_597_870.7;

/** Energy equivalent of 1 Megaton of TNT in Joules (1 Mt TNT ≈ 4.184 × 10^15 J). */
export const JOULES_PER_MEGATON_TNT = 4.184e15;

/** Unit conversion factor from km/s to m/s. */
const KM_PER_SEC_TO_M_PER_SEC = 1_000;

/** Unit conversion factor from g/cm³ to kg/m³ (1 g/cm³ = 1,000 kg/m³). */
const G_CM3_TO_KG_M3 = 1_000;

/**
 * Typical bulk densities by asteroid spectral/composition class in g/cm³.
 * - C-type (Carbonaceous): ~1.3 g/cm³ (porous, carbon- and volatile-rich rubble piles)
 * - S-type (Stony / Silicaceous): ~2.7 g/cm³ (iron- and magnesium-silicate rock)
 * - M-type (Metallic): ~5.3 g/cm³ (iron-nickel rich bodies with partial porosity)
 */
export const ASTEROID_DENSITY_G_CM3: Readonly<Record<AsteroidCompositionType, number>> = {
  C: 1.3,
  S: 2.7,
  M: 5.3,
};

/**
 * Typical bulk densities by asteroid spectral/composition class in SI units (kg/m³).
 */
export const ASTEROID_DENSITY_KG_M3: Readonly<Record<AsteroidCompositionType, number>> = {
  C: ASTEROID_DENSITY_G_CM3.C * G_CM3_TO_KG_M3,
  S: ASTEROID_DENSITY_G_CM3.S * G_CM3_TO_KG_M3,
  M: ASTEROID_DENSITY_G_CM3.M * G_CM3_TO_KG_M3,
};

/**
 * Detailed composition profiles combining density assumptions and typical albedo ranges.
 */
export const COMPOSITION_PROFILES: Readonly<
  Record<AsteroidCompositionType, CompositionProfile>
> = {
  C: {
    type: 'C',
    label: 'C-Type (Carbonaceous)',
    description: 'Dark, carbon-rich porous rubble-pile asteroids (~1.3 g/cm³).',
    densityKgPerM3: ASTEROID_DENSITY_KG_M3.C,
    albedoRange: [0.03, 0.1],
  },
  S: {
    type: 'S',
    label: 'S-Type (Stony)',
    description: 'Silicate- and nickel-iron-bearing rocky asteroids (~2.7 g/cm³).',
    densityKgPerM3: ASTEROID_DENSITY_KG_M3.S,
    albedoRange: [0.1, 0.22],
  },
  M: {
    type: 'M',
    label: 'M-Type (Metallic)',
    description: 'Dense iron-nickel rich metallic asteroids (~5.3 g/cm³).',
    densityKgPerM3: ASTEROID_DENSITY_KG_M3.M,
    albedoRange: [0.1, 0.18],
  },
};

/**
 * Output of the spherical asteroid mass estimation model.
 */
export interface MassEstimationResult {
  meanDiameterMeters: number;
  radiusMeters: number;
  volumeM3: number;
  densityKgPerM3: number;
  estimatedMassKg: number;
}

/**
 * Output of the classical kinetic energy calculation.
 */
export interface KineticEnergyResult {
  velocityKmPerSec: number;
  velocityMetersPerSec: number;
  kineticEnergyJoules: number;
  tntEquivalentMegatons: number;
}

/**
 * Validates that a physical input is a finite, non-negative number.
 */
function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a finite, non-negative number.`);
  }
}

/**
 * Computes the arithmetic mean of estimated minimum and maximum asteroid diameters (meters).
 *
 * Physical assumption:
 * - NASA NeoWs estimates diameter ranges from absolute magnitude (H) using standard
 *   albedo bounds (typically 0.05 to 0.25). Taking the midpoint provides a balanced
 *   baseline diameter for bulk volume and mass estimates.
 */
export function calculateMeanDiameterMeters(
  minDiameterMeters: number,
  maxDiameterMeters: number
): number {
  assertNonNegativeFinite(minDiameterMeters, 'minDiameterMeters');
  assertNonNegativeFinite(maxDiameterMeters, 'maxDiameterMeters');
  return (minDiameterMeters + maxDiameterMeters) / 2;
}

/**
 * Computes the volume of a sphere (m³) using V = (4/3) * π * r³.
 *
 * Physical assumption:
 * - Real asteroids are often irregular triaxial ellipsoids or contact binaries;
 *   a homogeneous sphere of radius r = meanDiameter / 2 is used as a first-order
 *   approximation when radar shape models are unavailable.
 */
export function calculateSphereVolumeM3(radiusMeters: number): number {
  assertNonNegativeFinite(radiusMeters, 'radiusMeters');
  return (4 / 3) * Math.PI * radiusMeters ** 3;
}

/**
 * Estimates asteroid mass (kg) from its min/max diameter range (meters) and composition class.
 *
 * Model:
 * 1. Mean diameter: d = (d_min + d_max) / 2
 * 2. Radius: r = d / 2
 * 3. Spherical volume: V = (4/3) * π * r³
 * 4. Uniform bulk density mass: m = ρ * V
 *
 * Physical assumptions:
 * - Homogeneous internal density equal to the selected spectral class average.
 * - Spherical body geometry with no shape-elongation correction.
 */
export function estimateAsteroidMass(
  minDiameterMeters: number,
  maxDiameterMeters: number,
  compositionType: AsteroidCompositionType = 'S'
): MassEstimationResult {
  const meanDiameterMeters = calculateMeanDiameterMeters(
    minDiameterMeters,
    maxDiameterMeters
  );
  const radiusMeters = meanDiameterMeters / 2;
  const volumeM3 = calculateSphereVolumeM3(radiusMeters);
  const densityKgPerM3 = ASTEROID_DENSITY_KG_M3[compositionType];
  const estimatedMassKg = volumeM3 * densityKgPerM3;

  return {
    meanDiameterMeters,
    radiusMeters,
    volumeM3,
    densityKgPerM3,
    estimatedMassKg,
  };
}

/**
 * Calculates classical kinetic energy in Joules and Megatons of TNT equivalent.
 *
 * Model:
 * 1. Velocity conversion: v (m/s) = v (km/s) * 1,000
 * 2. Kinetic energy: Ek = 0.5 * m * v²
 * 3. TNT equivalent: E_Mt = Ek / 4.184e15
 *
 * Physical assumptions:
 * - Non-relativistic Newtonian mechanics (valid because NEO relative speeds of
 *   ~5–70 km/s are << 0.03% of the speed of light).
 * - Represents total pre-entry kinetic energy; does not subtract atmospheric
 *   ablation, airburst fragmentation, or impact-angle energy losses.
 */
export function calculateKineticEnergy(
  massKg: number,
  velocityKmPerSec: number
): KineticEnergyResult {
  assertNonNegativeFinite(massKg, 'massKg');
  assertNonNegativeFinite(velocityKmPerSec, 'velocityKmPerSec');

  const velocityMetersPerSec = velocityKmPerSec * KM_PER_SEC_TO_M_PER_SEC;
  const kineticEnergyJoules = 0.5 * massKg * velocityMetersPerSec ** 2;
  const tntEquivalentMegatons = kineticEnergyJoules / JOULES_PER_MEGATON_TNT;

  return {
    velocityKmPerSec,
    velocityMetersPerSec,
    kineticEnergyJoules,
    tntEquivalentMegatons,
  };
}

/**
 * Converts a miss distance in kilometers to Lunar Distances (LD).
 *
 * Physical assumption:
 * - Uses the standard mean Earth-Moon distance of 1 LD = 384,400 km.
 */
export function kmToLunarDistance(distanceKm: number): number {
  assertNonNegativeFinite(distanceKm, 'distanceKm');
  return distanceKm / LUNAR_DISTANCE_KM;
}

/**
 * Derives a qualitative risk classification for UI telemetry badges.
 *
 * Heuristic thresholds (for observatory visualization, not an official Torino/Palermo scale):
 * - 'high': Potentially hazardous AND passes within 5 LD OR energy >= 100 Mt TNT
 * - 'elevated': Potentially hazardous OR passes within 10 LD with energy >= 10 Mt TNT
 * - 'moderate': Passes within 20 LD OR energy >= 1 Mt TNT
 * - 'low': All other tracked flybys
 */
export function classifyRiskLevel(
  isPotentiallyHazardous: boolean,
  missDistanceLunar: number,
  tntEquivalentMegatons: number
): RiskLevel {
  if (
    isPotentiallyHazardous &&
    (missDistanceLunar <= 5 || tntEquivalentMegatons >= 100)
  ) {
    return 'high';
  }
  if (
    isPotentiallyHazardous ||
    (missDistanceLunar <= 10 && tntEquivalentMegatons >= 10)
  ) {
    return 'elevated';
  }
  if (missDistanceLunar <= 20 || tntEquivalentMegatons >= 1) {
    return 'moderate';
  }
  return 'low';
}

/**
 * Computes the complete AsteroidPhysicsMetrics bundle for a NASA NeoWs Asteroid record.
 *
 * Physical assumptions:
 * - Uses the first entry in `close_approach_data` as the primary encounter.
 * - Defaults to 'S' (stony) composition when spectral taxonomy is not provided by NeoWs.
 */
export function calculateAsteroidPhysicsMetrics(
  asteroid: Asteroid,
  compositionType: AsteroidCompositionType = 'S'
): AsteroidPhysicsMetrics {
  const { estimated_diameter_min, estimated_diameter_max } =
    asteroid.estimated_diameter.meters;

  const massResult = estimateAsteroidMass(
    estimated_diameter_min,
    estimated_diameter_max,
    compositionType
  );

  const primaryApproach = asteroid.close_approach_data[0];
  const velocityKmPerSec = primaryApproach
    ? Number.parseFloat(primaryApproach.relative_velocity.kilometers_per_second) || 0
    : 0;
  const missDistanceKm = primaryApproach
    ? Number.parseFloat(primaryApproach.miss_distance.kilometers) || 0
    : 0;

  const energyResult = calculateKineticEnergy(
    massResult.estimatedMassKg,
    velocityKmPerSec
  );

  const missDistanceLunar = kmToLunarDistance(missDistanceKm);
  const missDistanceAu = missDistanceKm / AU_IN_KM;

  const riskLevel = classifyRiskLevel(
    asteroid.is_potentially_hazardous_asteroid,
    missDistanceLunar,
    energyResult.tntEquivalentMegatons
  );

  return {
    compositionType,
    densityKgPerM3: massResult.densityKgPerM3,
    meanDiameterMeters: massResult.meanDiameterMeters,
    radiusMeters: massResult.radiusMeters,
    volumeM3: massResult.volumeM3,
    estimatedMassKg: massResult.estimatedMassKg,
    velocityKmPerSec: energyResult.velocityKmPerSec,
    velocityMetersPerSec: energyResult.velocityMetersPerSec,
    missDistanceKm,
    missDistanceLunar,
    missDistanceAu,
    kineticEnergyJoules: energyResult.kineticEnergyJoules,
    tntEquivalentMegatons: energyResult.tntEquivalentMegatons,
    riskLevel,
  };
}
