import { CHARACTER_ARCHETYPES, MID_ROUTE_EVENTS, ROUTE_MODIFIERS } from './archetypes.ts';
import { createRng, pickOne } from './prng.ts';
import type { CharacterArchetype, DailyRoute, PacingTier, ResolvedStop, RouteModifier } from './types.ts';

const PACING_SEQUENCE: readonly PacingTier[] = [
  'setup',
  'deception',
  'resource',
  'family',
  'moral',
  'climax',
];

export const STARTING_FUEL = 60;
export const STARTING_HULL = 85;
export const STARTING_HUMANITY = 100;
export const MAX_CABIN_SEATS = 5;

function computeRouteNumber(routeId: string): number {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(routeId);
  if (dateMatch) {
    const epochStart = Date.UTC(2026, 10, 1); // Nov 1, 2026
    const y = Number(dateMatch[1]);
    const m = Number(dateMatch[2]) - 1;
    const d = Number(dateMatch[3]);
    const diffDays = Math.floor((Date.UTC(y, m, d) - epochStart) / 86400000);
    return Math.max(1, diffDays + 1);
  }
  let sum = 0;
  for (let i = 0; i < routeId.length; i++) {
    sum = (sum * 31 + routeId.charCodeAt(i)) % 999;
  }
  return Math.max(100, sum);
}

function buildCandidateRoute(
  routeId: string,
  nonce: number,
  modifier: RouteModifier,
): DailyRoute {
  const rng = createRng(`${routeId}::v1::${nonce}`);
  const usedIds = new Set<string>();
  const stops: ResolvedStop[] = [];

  for (let i = 0; i < PACING_SEQUENCE.length; i++) {
    const tier = PACING_SEQUENCE[i] ?? 'moral';
    let pool = CHARACTER_ARCHETYPES.filter(
      (a) => a.pacingTier === tier && !usedIds.has(a.id),
    );
    if (pool.length === 0) {
      pool = CHARACTER_ARCHETYPES.filter((a) => !usedIds.has(a.id));
    }

    const picked: CharacterArchetype = pickOne(pool, rng);
    usedIds.add(picked.id);

    const variant = pickOne(picked.variants, rng);
    stops.push({
      stopNumber: i + 1,
      archetypeId: picked.id,
      name: picked.name,
      role: picked.role,
      seatCode: picked.seatCode,
      seatsRequired: picked.seatsRequired,
      nationalityLabel: picked.visuals.nationalityLabel,
      plea: variant.pleaOverride ?? picked.plea,
      visuals: picked.visuals,
      truth: variant,
    });
  }

  const midEvent = pickOne(MID_ROUTE_EVENTS, rng);
  const midEventAfterStop = 3; // Triggers after Stop 3 transit

  return {
    routeId,
    routeNumber: computeRouteNumber(routeId),
    modifier,
    stops,
    midEventAfterStop,
    midEvent,
  };
}

/**
 * Verifies that a generated route is both tense and mathematically winnable:
 * - At least 2 infected threats (so paranoia has teeth)
 * - At least 2 clean survivors (so empathy is rewarded)
 * - Total clean fuel gain + starting fuel covers 5 transit drains with margin
 * - At least 1 two-seat family dilemma exists
 */
export function isRouteBalanced(route: DailyRoute): boolean {
  const infectedCount = route.stops.filter((s) => s.truth.isInfected).length;
  const cleanCount = route.stops.filter((s) => !s.truth.isInfected).length;
  if (infectedCount < 2 || cleanCount < 2) {
    return false;
  }

  const hasFamily = route.stops.some((s) => s.seatsRequired === 2);
  if (!hasFamily) {
    return false;
  }

  const totalTransitDrain = route.modifier.fuelDrainPerStop * (route.stops.length - 1);
  const cleanFuelAvailable = route.stops
    .filter((s) => !s.truth.isInfected)
    .reduce((acc, s) => acc + Math.max(0, s.truth.fuelDelta), 0);

  // Must be reachable without boarding an infected passenger for fuel
  return STARTING_FUEL + cleanFuelAvailable >= totalTransitDrain + 10;
}

export function generateDailyRoute(routeId: string): DailyRoute {
  const modRng = createRng(`${routeId}::modifier`);
  const modifier = pickOne(ROUTE_MODIFIERS, modRng);

  for (let nonce = 0; nonce < 40; nonce++) {
    const candidate = buildCandidateRoute(routeId, nonce, modifier);
    if (isRouteBalanced(candidate)) {
      return candidate;
    }
  }

  return buildCandidateRoute(routeId, 0, modifier);
}
