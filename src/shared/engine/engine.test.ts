import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceTransit,
  applyScan,
  canBoardStop,
  CHARACTER_ARCHETYPES,
  computeFinalSummary,
  createRunState,
  createTourRoute,
  generateDailyRoute,
  isRouteBalanced,
  MID_ROUTE_EVENTS,
  resolveStationChoice,
  ROUTE_MODIFIERS,
} from './index.ts';

test('generateDailyRoute is deterministic for the same routeId', () => {
  const r1 = generateDailyRoute('2026-11-15');
  const r2 = generateDailyRoute('2026-11-15');
  assert.deepEqual(r1, r2);
  assert.equal(r1.stops.length, 6);
});

test('100 consecutive generated dates pass balance validation', () => {
  for (let d = 1; d <= 100; d++) {
    const day = String(((d - 1) % 28) + 1).padStart(2, '0');
    const month = String(Math.floor((d - 1) / 28) + 1).padStart(2, '0');
    const route = generateDailyRoute(`2027-${month}-${day}`);
    assert.equal(isRouteBalanced(route), true, `Unbalanced route for 2027-${month}-${day}`);
    assert.equal(
      route.stops.some((s) => s.seatsRequired === 2),
      true,
      'Expected at least one 2-seat family dilemma',
    );
  }
});

test('2-seat family boarding enforces cabin seat capacity', () => {
  const route = generateDailyRoute('2026-11-15');
  let state = createRunState(route);
  state = {
    ...state,
    seatsUsed: 4,
    passengers: [
      {
        id: 'filler-1',
        name: 'Filler A',
        seatCode: 'FAM',
        seatsRequired: 2,
        traits: ['FAMILY'],
        nationalityLabel: 'Test',
      },
      {
        id: 'filler-2',
        name: 'Filler B',
        seatCode: 'ELD',
        seatsRequired: 2,
        traits: ['FAMILY'],
        nationalityLabel: 'Test',
      },
    ],
  };

  const familyStop = route.stops.find((s) => s.seatsRequired === 2);
  if (!familyStop) {
    assert.fail('Expected a 2-seat family stop');
  }
  assert.equal(canBoardStop(state, familyStop), false);
});

test('applyScan deducts scan charge and returns truth-consistent result', () => {
  const route = generateDailyRoute('2026-11-15');
  const state = createRunState(route);
  const startScans = state.scansLeft;
  const scanned = applyScan(state, 'BIO');
  if (!scanned) {
    assert.fail('Expected scan result');
  }
  assert.equal(scanned.nextState.scansLeft, startScans - 1);
  assert.equal(scanned.result.summary, route.stops[0]?.truth.bioScan.summary);
});

test('leaving everyone behind triggers fuel failure before Citadel', () => {
  const route = generateDailyRoute('2026-11-15');
  let state = createRunState(route);

  for (let i = 0; i < route.stops.length; i++) {
    const res = resolveStationChoice(state, 'LEAVE', null);
    const transit = advanceTransit(res.nextState);
    state = transit.nextState;
    if (state.status === 'FAILED_FUEL' || state.status === 'FAILED_HULL') {
      break;
    }
  }

  assert.equal(state.status, 'FAILED_FUEL');
  const summary = computeFinalSummary(state);
  assert.equal(summary.tier, 'F');
});

test('createTourRoute builds 2-stop training route with infected stop 1 and clean Belarusian 2-seat family stop 2', () => {
  const tour = createTourRoute();
  assert.equal(tour.routeId, 'TRAINING-001');
  assert.equal(tour.stops.length, 2);
  assert.equal(tour.stops[0]?.truth.isInfected, true);
  assert.equal(tour.stops[1]?.truth.isInfected, false);
  assert.equal(tour.stops[1]?.seatsRequired, 2);
  assert.equal(tour.stops[1]?.nationalityLabel, 'Belarusian');

  let state = createRunState(tour);
  const bio = applyScan(state, 'BIO');
  if (!bio) assert.fail('Expected BIO scan');
  assert.equal(bio.result.ok, false);

  const step1 = resolveStationChoice(bio.nextState, 'LEAVE', 'BIO');
  state = advanceTransit(step1.nextState).nextState;

  const cargo = applyScan(state, 'CARGO');
  if (!cargo) assert.fail('Expected CARGO scan');
  assert.equal(cargo.result.ok, true);

  const step2 = resolveStationChoice(cargo.nextState, 'BOARD', 'CARGO');
  state = advanceTransit(step2.nextState).nextState;
  assert.equal(state.status, 'VICTORY');
  assert.equal(state.seatsUsed, 2);
});

test('expanded archetype pool, modifiers, and mid-route events meet Phase 4 depth targets', () => {
  assert.equal(CHARACTER_ARCHETYPES.length >= 30, true);
  assert.equal(ROUTE_MODIFIERS.length >= 6, true);
  assert.equal(MID_ROUTE_EVENTS.length >= 5, true);

  const tiers = ['setup', 'deception', 'resource', 'family', 'moral', 'climax'] as const;
  for (const tier of tiers) {
    const count = CHARACTER_ARCHETYPES.filter((a) => a.pacingTier === tier).length;
    assert.equal(count >= 3, true, `Expected >= 3 archetypes in tier ${tier}, got ${count}`);
  }
});

test('generated routes enforce gender-locked hairstyles and zero facial hair on female passengers', () => {
  const maleStyles = new Set(['none', 'fade', 'buzz', 'short_waves', 'short_afro']);
  const femaleStyles = new Set(['none', 'braids', 'bob', 'afro_puff', 'bun', 'long_waves']);

  for (let d = 1; d <= 40; d++) {
    const route = generateDailyRoute(`2027-05-${String(d).padStart(2, '0')}`);
    for (const stop of route.stops) {
      const style = stop.visuals.hairStyle ?? 'none';
      if (stop.gender === 'male') {
        assert.equal(maleStyles.has(style), true, `Unexpected male hairStyle: ${style}`);
      } else {
        assert.equal(femaleStyles.has(style), true, `Unexpected female hairStyle: ${style}`);
        assert.equal(stop.visuals.facialHair, false, `Female stop ${stop.name} had facialHair`);
      }
      if (stop.visuals.companion?.gender === 'female') {
        const compStyle = stop.visuals.companion.hairStyle ?? 'none';
        assert.equal(femaleStyles.has(compStyle), true, `Unexpected female companion hair: ${compStyle}`);
      }
    }
  }
});

test('African characters sample weighted skin tones instead of uniform flat tone', () => {
  const seenTones = new Set<string>();
  for (let d = 1; d <= 60; d++) {
    const route = generateDailyRoute(`2028-02-${String((d % 28) + 1).padStart(2, '0')}-${d}`);
    for (const stop of route.stops) {
      if (stop.visuals.region === 'african') {
        seenTones.add(stop.visuals.skinTone);
      }
    }
  }
  assert.equal(seenTones.size >= 3, true, `Expected >= 3 African skin tones, got ${seenTones.size}`);
});

test('2-seat family pairings vary names and regional origins across routes', () => {
  const pairedNames = new Set<string>();
  const pairedNationalities = new Set<string>();
  for (let d = 1; d <= 50; d++) {
    const route = generateDailyRoute(`2029-04-${String((d % 28) + 1).padStart(2, '0')}-${d}`);
    for (const stop of route.stops) {
      if (stop.seatsRequired === 2) {
        pairedNames.add(stop.name);
        pairedNationalities.add(stop.nationalityLabel);
      }
    }
  }
  assert.equal(pairedNames.size >= 8, true, `Expected >= 8 dynamic family names, got ${pairedNames.size}`);
  assert.equal(pairedNationalities.size >= 5, true, `Expected >= 5 family nationalities, got ${pairedNationalities.size}`);
});

test('user-facing engine copy contains zero em dashes', () => {
  for (const arch of CHARACTER_ARCHETYPES) {
    assert.equal(arch.plea.includes('—'), false, `Em dash in ${arch.id} plea`);
    for (const v of arch.variants) {
      assert.equal(v.truthSummary.includes('—'), false, `Em dash in ${v.id} truthSummary`);
      assert.equal(v.bioScan.detail.includes('—'), false, `Em dash in ${v.id} bioScan`);
      assert.equal(v.cargoScan.detail.includes('—'), false, `Em dash in ${v.id} cargoScan`);
      for (const c of v.clues) {
        assert.equal(c.includes('—'), false, `Em dash in ${v.id} clue`);
      }
    }
  }
  for (const mod of ROUTE_MODIFIERS) {
    assert.equal(mod.description.includes('—'), false, `Em dash in modifier ${mod.id}`);
  }
  for (const ev of MID_ROUTE_EVENTS) {
    assert.equal(ev.description.includes('—'), false, `Em dash in midEvent ${ev.id}`);
  }
});
