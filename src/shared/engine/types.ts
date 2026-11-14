export type TraitTag =
  | 'MEDIC'
  | 'ENGINEER'
  | 'ARMED'
  | 'FUEL_CARRIER'
  | 'THIEF'
  | 'MORALE_BOOST'
  | 'FAMILY'
  | 'VACCINE'
  | 'VIP_BATTERY'
  | 'INFECTED';

export type SkinTone =
  | 'espresso'
  | 'umber'
  | 'bronze'
  | 'olive'
  | 'ochre'
  | 'tan'
  | 'fair';

export type EyeShape = 'almond' | 'hooded' | 'monolid' | 'wide' | 'narrow';

export type Headwear =
  | 'none'
  | 'hijab'
  | 'beanie'
  | 'cap'
  | 'veil'
  | 'turban'
  | 'glasses';

export type OutfitStyle =
  | 'medic_coat'
  | 'coveralls'
  | 'trench'
  | 'hoodie'
  | 'parka'
  | 'suit'
  | 'vest'
  | 'shawl';

export type PropType =
  | 'medkit'
  | 'jerrycan'
  | 'cryo'
  | 'wrench'
  | 'briefcase'
  | 'bag'
  | 'shotgun'
  | 'none';

export interface CompanionVisuals {
  skinTone: SkinTone;
  eyeShape: EyeShape;
  ageGroup: 'child' | 'adult' | 'elder';
  headwear: Headwear;
  relationLabel: string;
}

export interface PortraitVisuals {
  nationalityLabel: string;
  skinTone: SkinTone;
  eyeShape: EyeShape;
  headwear: Headwear;
  outfit: OutfitStyle;
  facialHair?: boolean;
  ageGroup: 'child' | 'adult' | 'elder';
  prop: PropType;
  companion?: CompanionVisuals;
}

export interface VisualTell {
  bloodSpatter?: boolean;
  sweating?: boolean;
  dilatedEyes?: boolean;
  trembling?: boolean;
  bandage?: 'arm' | 'neck' | 'none';
  collarShadow?: boolean;
  shieldPosture?: boolean;
}

export interface ScanResult {
  ok: boolean;
  summary: string;
  detail: string;
}

export interface TruthVariant {
  id: string;
  isInfected: boolean;
  traits: TraitTag[];
  pleaOverride?: string;
  clues: [string, string];
  bioScan: ScanResult;
  cargoScan: ScanResult;
  tell: VisualTell;
  fuelDelta: number;
  hullDelta: number;
  humanityBoard: number;
  humanityLeave: number;
  scansDelta: number;
  truthSummary: string;
}

export type PacingTier =
  | 'setup'
  | 'deception'
  | 'resource'
  | 'family'
  | 'moral'
  | 'climax';

export interface CharacterArchetype {
  id: string;
  name: string;
  role: string;
  seatCode: string;
  seatsRequired: 1 | 2;
  pacingTier: PacingTier;
  plea: string;
  visuals: PortraitVisuals;
  variants: TruthVariant[];
}

export interface ResolvedStop {
  stopNumber: number;
  archetypeId: string;
  name: string;
  role: string;
  seatCode: string;
  seatsRequired: 1 | 2;
  nationalityLabel: string;
  plea: string;
  visuals: PortraitVisuals;
  truth: TruthVariant;
}

export interface RouteModifier {
  id: string;
  name: string;
  description: string;
  fuelDrainPerStop: number;
  approachSeconds: number;
  lockSeconds: number;
  startingScans: number;
}

export interface InterStationEvent {
  id: string;
  title: string;
  description: string;
  kind: 'HORDE_AMBUSH' | 'FUEL_LEAK' | 'CABIN_FRICTION' | 'COLD_FRONT';
}

export interface DailyRoute {
  routeId: string;
  routeNumber: number;
  modifier: RouteModifier;
  stops: ResolvedStop[];
  midEventAfterStop: number;
  midEvent: InterStationEvent;
}

export interface Passenger {
  id: string;
  name: string;
  seatCode: string;
  seatsRequired: 1 | 2;
  traits: TraitTag[];
  nationalityLabel: string;
}

export type ScanMode = 'BIO' | 'CARGO';
export type DecisionChoice = 'BOARD' | 'LEAVE' | 'TIMEOUT';

export interface StopLogEntry {
  stopNumber: number;
  name: string;
  seatsRequired: 1 | 2;
  choice: DecisionChoice;
  scannedMode: ScanMode | null;
  outcomeLabel: string;
  detail: string;
  isGoodOutcome: boolean;
  humanityDelta: number;
}

export type GameStatus =
  | 'READY'
  | 'APPROACH'
  | 'LOCK'
  | 'TRANSIT'
  | 'VICTORY'
  | 'FAILED_FUEL'
  | 'FAILED_HULL';

export interface RunState {
  route: DailyRoute;
  stopIndex: number;
  fuel: number;
  hull: number;
  humanity: number;
  scansLeft: number;
  maxSeats: number;
  seatsUsed: number;
  passengers: Passenger[];
  log: StopLogEntry[];
  status: GameStatus;
  failReason: string | null;
}

export interface ResolutionEffect {
  title: string;
  description: string;
  tone: 'good' | 'warn' | 'danger' | 'cure';
  triggerShake: boolean;
  nextState: RunState;
}
