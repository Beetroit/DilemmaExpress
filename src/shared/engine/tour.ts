import { CHARACTER_ARCHETYPES } from './archetypes.ts';
import { rollPortraitVisuals } from './castPool.ts';
import { createRng } from './prng.ts';
import type { DailyRoute, ResolvedStop } from './types.ts';

function pickVariantStop(
  archetypeId: string,
  variantId: string,
  stopNumber: number,
): ResolvedStop {
  const archetype = CHARACTER_ARCHETYPES.find((a) => a.id === archetypeId);
  if (!archetype) {
    throw new Error(`Missing tour archetype: ${archetypeId}`);
  }
  const variant = archetype.variants.find((v) => v.id === variantId) ?? archetype.variants[0];
  if (!variant) {
    throw new Error(`Missing tour variant for: ${archetypeId}`);
  }
  const visuals = rollPortraitVisuals(
    archetype.visuals,
    archetype.gender,
    createRng(`TOUR::${archetype.id}::${stopNumber}`),
    archetype.visuals.region,
    archetype.visuals.nationalityLabel,
  );
  return {
    stopNumber,
    archetypeId: archetype.id,
    name: archetype.name,
    gender: archetype.gender,
    role: archetype.role,
    seatCode: archetype.seatCode,
    seatsRequired: archetype.seatsRequired,
    nationalityLabel: visuals.nationalityLabel,
    plea: variant.pleaOverride ?? archetype.plea,
    visuals,
    truth: variant,
  };
}

export function createTourRoute(): DailyRoute {
  return {
    routeId: 'TRAINING-001',
    routeNumber: 0,
    modifier: {
      id: 'training',
      name: 'TRAINING RUN',
      description: 'Clock paused. Learn Scan, Inspect, Fuel & 2-Seat Families.',
      fuelDrainPerStop: 15,
      approachSeconds: 6.5,
      lockSeconds: 5.5,
      startingScans: 2,
    },
    stops: [
      pickVariantStop('chidi_student', 'chidi_infected', 1),
      pickVariantStop('darya_pavel_belarus', 'darya_pavel_clean', 2),
    ],
    midEventAfterStop: 99,
    midEvent: {
      id: 'training_none',
      title: 'CLEAR TRACKS',
      description: 'Training route clear.',
      kind: 'CABIN_FRICTION',
    },
  };
}
