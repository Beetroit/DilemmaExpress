import { MAX_CABIN_SEATS, STARTING_FUEL, STARTING_HULL, STARTING_HUMANITY } from './generator.ts';
import type {
  DailyRoute,
  DecisionChoice,
  Passenger,
  ResolutionEffect,
  ResolvedStop,
  RunState,
  ScanMode,
  ScanResult,
} from './types.ts';

export function createRunState(route: DailyRoute): RunState {
  return {
    route,
    stopIndex: 0,
    fuel: STARTING_FUEL,
    hull: STARTING_HULL,
    humanity: STARTING_HUMANITY,
    scansLeft: route.modifier.startingScans,
    maxSeats: MAX_CABIN_SEATS,
    seatsUsed: 0,
    passengers: [],
    log: [],
    status: 'READY',
    failReason: null,
  };
}

export function getCurrentStop(state: RunState): ResolvedStop | null {
  return state.route.stops[state.stopIndex] ?? null;
}

export function canBoardStop(state: RunState, stop: ResolvedStop): boolean {
  return state.seatsUsed + stop.seatsRequired <= state.maxSeats;
}

export function applyScan(
  state: RunState,
  mode: ScanMode,
): { nextState: RunState; result: ScanResult } | null {
  const stop = getCurrentStop(state);
  if (!stop || state.scansLeft <= 0) {
    return null;
  }

  const result = mode === 'BIO' ? stop.truth.bioScan : stop.truth.cargoScan;
  return {
    nextState: {
      ...state,
      scansLeft: state.scansLeft - 1,
    },
    result,
  };
}

function removePassengerByTrait(
  passengers: readonly Passenger[],
  trait: Passenger['traits'][number],
): { updated: Passenger[]; found: Passenger | null } {
  const idx = passengers.findIndex((p) => p.traits.includes(trait));
  if (idx === -1) {
    return { updated: [...passengers], found: null };
  }
  const found = passengers[idx] ?? null;
  const updated = passengers.map((p, i) =>
    i === idx ? { ...p, traits: p.traits.filter((t) => t !== trait) } : p,
  );
  return { updated, found };
}

function popLastPassenger(passengers: readonly Passenger[]): {
  remaining: Passenger[];
  victim: Passenger | null;
} {
  if (passengers.length === 0) {
    return { remaining: [], victim: null };
  }
  const victim = passengers[passengers.length - 1] ?? null;
  return {
    remaining: passengers.slice(0, -1),
    victim,
  };
}

function calcSeatsUsed(passengers: readonly Passenger[]): number {
  return passengers.reduce((sum, p) => sum + p.seatsRequired, 0);
}

export function resolveStationChoice(
  state: RunState,
  choice: DecisionChoice,
  scannedMode: ScanMode | null,
): ResolutionEffect {
  const stop = getCurrentStop(state);
  if (!stop) {
    return {
      title: 'ROUTE COMPLETE',
      description: 'Arrived at Citadel.',
      tone: 'good',
      triggerShake: false,
      nextState: { ...state, status: 'VICTORY' },
    };
  }

  let nextFuel = state.fuel;
  let nextHull = state.hull;
  let nextHumanity = state.humanity;
  let nextScans = state.scansLeft;
  let nextPassengers = [...state.passengers];

  let title = '';
  let description = '';
  let tone: ResolutionEffect['tone'] = 'good';
  let triggerShake = false;
  let outcomeLabel = '';
  let isGoodOutcome = true;

  if (choice === 'BOARD') {
    if (!canBoardStop(state, stop)) {
      return resolveStationChoice(state, 'LEAVE', scannedMode);
    }

    const { truth } = stop;

    if (truth.isInfected) {
      const hasVaccine = truth.traits.includes('VACCINE');
      const { updated: afterMedic, found: medic } = removePassengerByTrait(
        nextPassengers,
        'MEDIC',
      );

      if (hasVaccine && medic) {
        nextPassengers = [
          ...afterMedic,
          {
            id: stop.archetypeId,
            name: 'Citadel Vaccine',
            seatCode: 'CURE',
            seatsRequired: 1,
            traits: ['VACCINE'],
            nationalityLabel: stop.nationalityLabel,
          },
        ];
        nextHumanity += truth.humanityBoard;
        title = 'CURE CONTAINED!';
        description = `${medic.name} sedated ${stop.name} and secured the Citadel Vaccine (+${truth.humanityBoard} Humanity).`;
        tone = 'cure';
        outcomeLabel = 'CURE SECURED';
        isGoodOutcome = true;
      } else if (medic) {
        nextPassengers = afterMedic;
        nextHull = Math.max(0, nextHull - 10);
        nextFuel = Math.min(100, nextFuel + truth.fuelDelta);
        title = 'OUTBREAK CONTAINED';
        description = `${stop.name} turned in the cabin! ${medic.name} burned their medkit to stop casualties (Hull -10%).`;
        tone = 'warn';
        triggerShake = true;
        outcomeLabel = 'STOPPED BY MEDIC';
        isGoodOutcome = false;
      } else {
        const { remaining, victim } = popLastPassenger(nextPassengers);
        nextPassengers = remaining;
        nextHull = Math.max(0, nextHull + truth.hullDelta);
        nextHumanity += truth.humanityBoard;
        nextFuel = Math.min(100, nextFuel + truth.fuelDelta);
        title = 'CABIN OUTBREAK!';
        description = victim
          ? `${stop.name} turned! Killed ${victim.name} before being thrown off (Hull ${truth.hullDelta}%).`
          : `${stop.name} lunged in the doorway before you kicked them clear (Hull ${truth.hullDelta}%).`;
        tone = 'danger';
        triggerShake = true;
        outcomeLabel = 'OUTBREAK!';
        isGoodOutcome = false;
      }
    } else {
      nextPassengers.push({
        id: stop.archetypeId,
        name: stop.name,
        seatCode: stop.seatCode,
        seatsRequired: stop.seatsRequired,
        traits: [...truth.traits],
        nationalityLabel: stop.nationalityLabel,
      });
      nextFuel = Math.min(100, nextFuel + truth.fuelDelta);
      nextHull = Math.min(100, nextHull + truth.hullDelta);
      nextHumanity += truth.humanityBoard;
      nextScans += truth.scansDelta;

      const bonuses: string[] = [];
      if (truth.fuelDelta > 0) bonuses.push(`Fuel +${truth.fuelDelta}%`);
      if (truth.hullDelta > 0) bonuses.push(`Hull +${truth.hullDelta}%`);
      if (truth.scansDelta > 0) bonuses.push(`+${truth.scansDelta} Scan`);

      title = stop.seatsRequired === 2 ? 'FAMILY BOARDED' : 'PASSENGER BOARDED';
      description = `${stop.truth.truthSummary}${bonuses.length > 0 ? ` (${bonuses.join(', ')})` : ''}`;
      tone = truth.humanityBoard < 0 ? 'warn' : 'good';
      outcomeLabel = truth.humanityBoard < 0 ? 'BOARDED (SUSPECT)' : 'BOARDED SAFE';
      isGoodOutcome = truth.humanityBoard >= 0;
    }
  } else {
    const prefix = choice === 'TIMEOUT' ? 'TIMER EXPIRED! ' : '';
    nextHumanity += stop.truth.humanityLeave;

    if (stop.truth.isInfected) {
      title = 'THREAT LEFT BEHIND';
      description = `${prefix}${stop.name} convulsed on the platform as the train pulled clear (+${stop.truth.humanityLeave} Humanity).`;
      tone = 'cure';
      outcomeLabel = 'AVOIDED INFECTED';
      isGoodOutcome = true;
    } else {
      title = stop.truth.humanityLeave >= 0 ? 'LEFT BEHIND' : 'ABANDONED SURVIVOR';
      description = `${prefix}${stop.truth.truthSummary} (${stop.truth.humanityLeave >= 0 ? '+' : ''}${stop.truth.humanityLeave} Humanity).`;
      tone = stop.truth.humanityLeave >= 0 ? 'good' : 'danger';
      outcomeLabel = stop.truth.humanityLeave >= 0 ? 'LEFT CORRUPT' : 'LEFT INNOCENT';
      isGoodOutcome = stop.truth.humanityLeave >= 0;
    }
  }

  const humanityDelta = nextHumanity - state.humanity;
  const nextLog = [
    ...state.log,
    {
      stopNumber: stop.stopNumber,
      name: stop.name,
      seatsRequired: stop.seatsRequired,
      choice,
      scannedMode,
      outcomeLabel,
      detail: description,
      isGoodOutcome,
      humanityDelta,
    },
  ];

  const nextState: RunState = {
    ...state,
    fuel: nextFuel,
    hull: nextHull,
    humanity: nextHumanity,
    scansLeft: nextScans,
    passengers: nextPassengers,
    seatsUsed: calcSeatsUsed(nextPassengers),
    log: nextLog,
    status: nextHull <= 0 ? 'FAILED_HULL' : 'TRANSIT',
    failReason: nextHull <= 0 ? 'Cabin doors buckled during an outbreak.' : null,
  };

  return {
    title,
    description,
    tone,
    triggerShake,
    nextState,
  };
}

export function advanceTransit(state: RunState): {
  nextState: RunState;
  midEventBanner: { title: string; description: string; tone: 'good' | 'warn' | 'danger' } | null;
} {
  if (state.status === 'FAILED_HULL' || state.hull <= 0) {
    return {
      nextState: {
        ...state,
        status: 'FAILED_HULL',
        failReason: state.failReason ?? 'Cabin hull collapsed under the horde.',
      },
      midEventBanner: null,
    };
  }

  const nextIndex = state.stopIndex + 1;
  if (nextIndex >= state.route.stops.length) {
    return {
      nextState: {
        ...state,
        stopIndex: nextIndex,
        status: 'VICTORY',
      },
      midEventBanner: null,
    };
  }

  let nextFuel = Math.max(0, state.fuel - state.route.modifier.fuelDrainPerStop);
  let nextHull = state.hull;
  let nextHumanity = state.humanity;
  let midEventBanner: { title: string; description: string; tone: 'good' | 'warn' | 'danger' } | null = null;

  // Trigger deterministic inter-station event after configured stop
  if (state.stopIndex + 1 === state.route.midEventAfterStop && nextFuel > 0) {
    const ev = state.route.midEvent;
    const hasArmed = state.passengers.some((p) => p.traits.includes('ARMED'));
    const hasEngineer = state.passengers.some((p) => p.traits.includes('ENGINEER'));
    const hasFuelCarrier = state.passengers.some((p) => p.traits.includes('FUEL_CARRIER'));
    const hasThief = state.passengers.some((p) => p.traits.includes('THIEF'));

    if (ev.kind === 'HORDE_AMBUSH') {
      if (hasArmed) {
        nextHumanity += 10;
        midEventBanner = {
          title: `${ev.title} — REPELLED`,
          description: 'Armed guard blasted runners off the roof! (+10 Humanity, 0% Hull loss).',
          tone: 'good',
        };
      } else {
        nextHull = Math.max(0, nextHull - 20);
        midEventBanner = {
          title: `${ev.title} — BREACH!`,
          description: 'No armed guard aboard! Horde battered the rear door (Hull -20%).',
          tone: 'danger',
        };
      }
    } else if (ev.kind === 'FUEL_LEAK') {
      if (hasEngineer) {
        nextFuel = Math.min(100, nextFuel + 10);
        midEventBanner = {
          title: `${ev.title} — SEALED`,
          description: 'Engineer welded the split diesel valve mid-run (+10% Fuel saved).',
          tone: 'good',
        };
      } else if (hasThief && !hasArmed) {
        nextFuel = Math.max(0, nextFuel - 10);
        midEventBanner = {
          title: `${ev.title} — SABOTAGE`,
          description: 'Unchecked thief siphoned reserve fuel during the leak (Fuel -10%).',
          tone: 'warn',
        };
      } else {
        nextFuel = Math.max(0, nextFuel - 5);
        midEventBanner = {
          title: ev.title,
          description: 'Valves rattled loose in the freeze (Fuel -5%).',
          tone: 'warn',
        };
      }
    } else if (ev.kind === 'COLD_FRONT') {
      if (hasEngineer || hasFuelCarrier) {
        nextFuel = Math.min(100, nextFuel + 5);
        midEventBanner = {
          title: `${ev.title} — CLEARED`,
          description: 'Diesel pressure held steady over the frozen grade (+5% Fuel).',
          tone: 'good',
        };
      } else {
        nextFuel = Math.max(0, nextFuel - 6);
        midEventBanner = {
          title: `${ev.title} — GRADE DRAG`,
          description: 'Switchgear froze solid! Engine strained up the ridge (Fuel -6%).',
          tone: 'warn',
        };
      }
    } else {
      // CABIN_FRICTION
      if (hasThief && !hasArmed) {
        nextHumanity -= 15;
        midEventBanner = {
          title: `${ev.title} — ROBBERY`,
          description: 'Thief robbed fellow passengers in the dark (-15 Humanity).',
          tone: 'warn',
        };
      } else {
        const hasMorale = state.passengers.some((p) => p.traits.includes('MORALE_BOOST'));
        if (hasMorale) {
          nextHumanity += 15;
          midEventBanner = {
            title: `${ev.title} — STEADIED`,
            description: 'Calm voices kept the carriage united (+15 Humanity).',
            tone: 'good',
          };
        }
      }
    }
  }

  if (nextHull <= 0) {
    return {
      nextState: {
        ...state,
        stopIndex: nextIndex,
        fuel: nextFuel,
        hull: 0,
        humanity: nextHumanity,
        status: 'FAILED_HULL',
        failReason: 'Horde tore through the carriage mid-route.',
      },
      midEventBanner,
    };
  }

  if (nextFuel <= 0) {
    return {
      nextState: {
        ...state,
        stopIndex: nextIndex,
        fuel: 0,
        hull: nextHull,
        humanity: nextHumanity,
        status: 'FAILED_FUEL',
        failReason: 'Locomotive ran dry in Sector 9 before reaching the next station.',
      },
      midEventBanner,
    };
  }

  return {
    nextState: {
      ...state,
      stopIndex: nextIndex,
      fuel: nextFuel,
      hull: nextHull,
      humanity: nextHumanity,
      status: 'APPROACH',
    },
    midEventBanner,
  };
}

export function computeFinalSummary(state: RunState): {
  finalScore: number;
  rankTitle: string;
  tier: 'S' | 'A' | 'B' | 'C' | 'F';
  shareGrid: string;
} {
  const familyBonus =
    state.passengers.filter((p) => p.traits.includes('FAMILY')).length * 15;
  const hasCure = state.passengers.some((p) => p.traits.includes('VACCINE'));
  const savedSeats = state.seatsUsed;
  const finalScore =
    state.status === 'VICTORY'
      ? Math.max(0, state.humanity + savedSeats * 20 + familyBonus + (hasCure ? 40 : 0))
      : Math.max(0, Math.floor(state.humanity / 2));

  let rankTitle = 'ASHES ON THE RAILS';
  let tier: 'S' | 'A' | 'B' | 'C' | 'F' = 'F';

  if (state.status !== 'VICTORY') {
    rankTitle = state.status === 'FAILED_FUEL' ? 'STRANDED IN SECTOR 9' : 'OVERRUN BY THE HORDE';
    tier = 'F';
  } else if (savedSeats === 0) {
    rankTitle = 'GHOST TRAIN CONDUCTOR';
    tier = 'C';
  } else if (finalScore >= 260) {
    rankTitle = 'ANGEL OF THE APOCALYPSE';
    tier = 'S';
  } else if (finalScore >= 185) {
    rankTitle = 'HARDENED GUARDIAN';
    tier = 'A';
  } else if (finalScore >= 115) {
    rankTitle = 'COLD PRAGMATIST';
    tier = 'B';
  } else {
    rankTitle = 'SHAKEN SURVIVOR';
    tier = 'C';
  }

  const icons = state.log.map((entry) => {
    if (entry.outcomeLabel === 'CURE SECURED') return '💉';
    if (entry.outcomeLabel === 'OUTBREAK!') return '☣️';
    if (entry.choice === 'BOARD') return '🟢';
    return '⛔';
  });

  return {
    finalScore,
    rankTitle,
    tier,
    shareGrid: `[ ${icons.join(' ')} ]`,
  };
}
