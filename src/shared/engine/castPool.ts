import { pickOne, type RngFn } from './prng.ts';
import type {
  CharacterArchetype,
  CompanionVisuals,
  EyeShape,
  Gender,
  HairColor,
  HairStyle,
  Headwear,
  PortraitVisuals,
  RegionGroup,
  ResolvedStop,
  SkinTone,
  TruthVariant,
} from './types.ts';

interface WeightedOption<T> {
  value: T;
  weight: number;
}

interface RegionCultureProfile {
  region: RegionGroup;
  nationalities: readonly string[];
  eyeShapes: readonly WeightedOption<EyeShape>[];
  maleFirstNames: readonly string[];
  femaleFirstNames: readonly string[];
  surnames: readonly string[];
}

const SKIN_WEIGHTS_BY_REGION: Record<RegionGroup, readonly WeightedOption<SkinTone>[]> = {
  african: [
    { value: 'espresso', weight: 28 },
    { value: 'umber', weight: 28 },
    { value: 'bronze', weight: 22 },
    { value: 'ochre', weight: 14 },
    { value: 'tan', weight: 8 },
  ],
  middle_eastern: [
    { value: 'bronze', weight: 18 },
    { value: 'olive', weight: 42 },
    { value: 'tan', weight: 28 },
    { value: 'fair', weight: 12 },
  ],
  south_asian: [
    { value: 'umber', weight: 24 },
    { value: 'bronze', weight: 44 },
    { value: 'olive', weight: 22 },
    { value: 'tan', weight: 10 },
  ],
  east_asian: [
    { value: 'ochre', weight: 38 },
    { value: 'tan', weight: 42 },
    { value: 'fair', weight: 20 },
  ],
  latam: [
    { value: 'umber', weight: 10 },
    { value: 'bronze', weight: 32 },
    { value: 'olive', weight: 30 },
    { value: 'tan', weight: 20 },
    { value: 'fair', weight: 8 },
  ],
  indigenous: [
    { value: 'bronze', weight: 35 },
    { value: 'tan', weight: 45 },
    { value: 'olive', weight: 20 },
  ],
  european: [
    { value: 'tan', weight: 16 },
    { value: 'olive', weight: 18 },
    { value: 'fair', weight: 66 },
  ],
};

const MALE_HAIR_BY_REGION: Record<RegionGroup, readonly WeightedOption<HairStyle>[]> = {
  african: [
    { value: 'fade', weight: 40 },
    { value: 'short_afro', weight: 32 },
    { value: 'buzz', weight: 18 },
    { value: 'short_waves', weight: 10 },
  ],
  middle_eastern: [
    { value: 'short_waves', weight: 42 },
    { value: 'fade', weight: 36 },
    { value: 'buzz', weight: 22 },
  ],
  south_asian: [
    { value: 'short_waves', weight: 44 },
    { value: 'fade', weight: 34 },
    { value: 'buzz', weight: 22 },
  ],
  east_asian: [
    { value: 'short_waves', weight: 48 },
    { value: 'fade', weight: 32 },
    { value: 'buzz', weight: 20 },
  ],
  latam: [
    { value: 'fade', weight: 38 },
    { value: 'short_waves', weight: 34 },
    { value: 'buzz', weight: 18 },
    { value: 'short_afro', weight: 10 },
  ],
  indigenous: [
    { value: 'short_waves', weight: 45 },
    { value: 'buzz', weight: 35 },
    { value: 'fade', weight: 20 },
  ],
  european: [
    { value: 'short_waves', weight: 46 },
    { value: 'fade', weight: 30 },
    { value: 'buzz', weight: 24 },
  ],
};

const FEMALE_HAIR_BY_REGION: Record<RegionGroup, readonly WeightedOption<HairStyle>[]> = {
  african: [
    { value: 'braids', weight: 38 },
    { value: 'afro_puff', weight: 26 },
    { value: 'bob', weight: 16 },
    { value: 'bun', weight: 12 },
    { value: 'long_waves', weight: 8 },
  ],
  middle_eastern: [
    { value: 'long_waves', weight: 46 },
    { value: 'bun', weight: 30 },
    { value: 'bob', weight: 24 },
  ],
  south_asian: [
    { value: 'long_waves', weight: 48 },
    { value: 'bun', weight: 32 },
    { value: 'braids', weight: 20 },
  ],
  east_asian: [
    { value: 'bob', weight: 42 },
    { value: 'long_waves', weight: 36 },
    { value: 'bun', weight: 22 },
  ],
  latam: [
    { value: 'long_waves', weight: 42 },
    { value: 'braids', weight: 22 },
    { value: 'bob', weight: 20 },
    { value: 'bun', weight: 16 },
  ],
  indigenous: [
    { value: 'long_waves', weight: 48 },
    { value: 'braids', weight: 34 },
    { value: 'bun', weight: 18 },
  ],
  european: [
    { value: 'long_waves', weight: 42 },
    { value: 'bob', weight: 34 },
    { value: 'bun', weight: 24 },
  ],
};

const REGION_PROFILES: Record<RegionGroup, RegionCultureProfile> = {
  african: {
    region: 'african',
    nationalities: ['Nigerian', 'Ghanaian', 'Kenyan', 'South African', 'African-American', 'Senegalese'],
    eyeShapes: [
      { value: 'wide', weight: 45 },
      { value: 'almond', weight: 40 },
      { value: 'hooded', weight: 15 },
    ],
    maleFirstNames: ['Chidi', 'Kofi', 'Samuel', 'Marcus', 'Tunde', 'Kwame', 'Jabari', 'Sefu', 'Darius', 'Emeka'],
    femaleFirstNames: ['Amina', 'Zuri', 'Adaobi', 'Nia', 'Amara', 'Thandi', 'Yaa', 'Kendra', 'Sanaa', 'Folake'],
    surnames: ['Okafor', 'Mensah', 'Ochieng', 'Mbeki', 'Vance', 'Diallo', 'Banda', 'Adebayo', 'Boateng', 'Ndlovu'],
  },
  middle_eastern: {
    region: 'middle_eastern',
    nationalities: ['Jordanian', 'Lebanese', 'Syrian', 'Moroccan', 'Egyptian'],
    eyeShapes: [
      { value: 'almond', weight: 55 },
      { value: 'hooded', weight: 25 },
      { value: 'wide', weight: 20 },
    ],
    maleFirstNames: ['Tarek', 'Rafi', 'Omar', 'Zaid', 'Karim', 'Samir', 'Nabil'],
    femaleFirstNames: ['Fatima', 'Nadia', 'Layla', 'Yasmin', 'Salma', 'Rania', 'Leila'],
    surnames: ['Al-Mansoor', 'Haddad', 'Benali', 'Khoury', 'Farouk', 'Darwish', 'Nassar'],
  },
  south_asian: {
    region: 'south_asian',
    nationalities: ['Indian', 'Pakistani', 'Bangladeshi', 'Sri Lankan'],
    eyeShapes: [
      { value: 'almond', weight: 58 },
      { value: 'wide', weight: 26 },
      { value: 'hooded', weight: 16 },
    ],
    maleFirstNames: ['Harpreet', 'Arjun', 'Rohan', 'Bilal', 'Dev', 'Zain', 'Kabir'],
    femaleFirstNames: ['Priya', 'Ayesha', 'Ananya', 'Sana', 'Meera', 'Zoya', 'Kavya'],
    surnames: ['Gill', 'Nair', 'Malik', 'Patel', 'Rahman', 'Sharma', 'Qureshi'],
  },
  east_asian: {
    region: 'east_asian',
    nationalities: ['Japanese', 'Korean', 'Taiwanese', 'Vietnamese'],
    eyeShapes: [
      { value: 'monolid', weight: 65 },
      { value: 'almond', weight: 25 },
      { value: 'narrow', weight: 10 },
    ],
    maleFirstNames: ['Kenji', 'Min-jun', 'Wei', 'Haruto', 'Duc', 'Joon', 'Kaito'],
    femaleFirstNames: ['Sora', 'Yuna', 'Mei', 'Hana', 'Linh', 'Min', 'Ji-soo'],
    surnames: ['Takahashi', 'Park', 'Chen', 'Tran', 'Sato', 'Kim', 'Nguyen'],
  },
  latam: {
    region: 'latam',
    nationalities: ['Brazilian', 'Mexican', 'Peruvian', 'Colombian', 'Chilean'],
    eyeShapes: [
      { value: 'almond', weight: 50 },
      { value: 'hooded', weight: 30 },
      { value: 'wide', weight: 20 },
    ],
    maleFirstNames: ['Mateo', 'Diego', 'Carlos', 'Lucas', 'Rafael', 'Tomas', 'Javier'],
    femaleFirstNames: ['Sofia', 'Camila', 'Valeria', 'Lucia', 'Elena', 'Mariana', 'Isabela'],
    surnames: ['Silva', 'Morales', 'Reyes', 'Rojas', 'Mendoza', 'Costa', 'Vargas'],
  },
  indigenous: {
    region: 'indigenous',
    nationalities: ['Indigenous-Canadian', 'Cree-Metis'],
    eyeShapes: [
      { value: 'hooded', weight: 50 },
      { value: 'almond', weight: 35 },
      { value: 'narrow', weight: 15 },
    ],
    maleFirstNames: ['Noah', 'Caleb', 'Liam', 'Owen'],
    femaleFirstNames: ['Maya', 'Tala', 'Autumn', 'Kaya'],
    surnames: ['Cardinal', 'Mercredi', 'Bear', 'Sinclair'],
  },
  european: {
    region: 'european',
    nationalities: ['Polish', 'Belarusian', 'Ukrainian', 'Norwegian', 'Danish', 'Irish', 'Greek', 'British-American'],
    eyeShapes: [
      { value: 'hooded', weight: 40 },
      { value: 'narrow', weight: 30 },
      { value: 'almond', weight: 20 },
      { value: 'wide', weight: 10 },
    ],
    maleFirstNames: ['Mateusz', 'Pavel', 'Soren', 'Aris', 'Tomasz', 'Lukas', 'Connor', 'Viktor'],
    femaleFirstNames: ['Darya', 'Kira', 'Ingrid', 'Catherine', 'Zofia', 'Freya', 'Mila', 'Nora'],
    surnames: ['Nowak', 'Volkov', 'Solberg', 'Lindqvist', 'Thorne', 'Kowalski', 'Petrov', 'Byrne'],
  },
};

function pickWeighted<T>(options: readonly WeightedOption<T>[], rng: RngFn): T {
  const total = options.reduce((sum, item) => sum + item.weight, 0);
  let roll = rng() * total;
  for (const item of options) {
    roll -= item.weight;
    if (roll <= 0) {
      return item.value;
    }
  }
  const first = options[0];
  if (!first) {
    throw new Error('Cannot pick weighted option from empty array');
  }
  return first.value;
}

export function inferRegionFromNationality(nationalityLabel: string): RegionGroup {
  const norm = nationalityLabel.toLowerCase();
  if (
    norm.includes('nigerian') ||
    norm.includes('ghana') ||
    norm.includes('kenya') ||
    norm.includes('south african') ||
    norm.includes('african') ||
    norm.includes('senegal')
  ) {
    return 'african';
  }
  if (
    norm.includes('jordan') ||
    norm.includes('leban') ||
    norm.includes('syria') ||
    norm.includes('morocc') ||
    norm.includes('egypt')
  ) {
    return 'middle_eastern';
  }
  if (
    norm.includes('indian') ||
    norm.includes('pakistan') ||
    norm.includes('bangladesh') ||
    norm.includes('sri lanka')
  ) {
    return 'south_asian';
  }
  if (
    norm.includes('japan') ||
    norm.includes('korean') ||
    norm.includes('taiwan') ||
    norm.includes('vietnam')
  ) {
    return 'east_asian';
  }
  if (
    norm.includes('brazil') ||
    norm.includes('mexic') ||
    norm.includes('peruv') ||
    norm.includes('colomb') ||
    norm.includes('chile')
  ) {
    return 'latam';
  }
  if (norm.includes('indigenous')) {
    return 'indigenous';
  }
  return 'european';
}

function rollHairColor(
  region: RegionGroup,
  ageGroup: 'child' | 'adult' | 'elder',
  rng: RngFn,
): HairColor {
  if (ageGroup === 'elder') {
    return pickWeighted(
      [
        { value: 'silver', weight: 65 },
        { value: 'dark_brown', weight: 20 },
        { value: 'black', weight: 15 },
      ],
      rng,
    );
  }
  if (region === 'african' || region === 'east_asian' || region === 'south_asian') {
    return pickWeighted(
      [
        { value: 'black', weight: 58 },
        { value: 'dark_brown', weight: 26 },
        { value: 'chestnut', weight: 10 },
        { value: 'auburn', weight: 4 },
        { value: 'silver', weight: 2 },
      ],
      rng,
    );
  }
  return pickWeighted(
    [
      { value: 'dark_brown', weight: 32 },
      { value: 'black', weight: 24 },
      { value: 'chestnut', weight: 25 },
      { value: 'auburn', weight: 13 },
      { value: 'silver', weight: 6 },
    ],
    rng,
  );
}

function rollHairStyle(
  gender: Gender,
  region: RegionGroup,
  headwear: Headwear,
  rng: RngFn,
): HairStyle {
  if (headwear === 'hijab' || headwear === 'veil' || headwear === 'turban') {
    return 'none';
  }
  const pool = gender === 'male' ? MALE_HAIR_BY_REGION[region] : FEMALE_HAIR_BY_REGION[region];
  return pickWeighted(pool, rng);
}

export function rollPortraitVisuals(
  base: PortraitVisuals,
  gender: Gender,
  rng: RngFn,
  overrideRegion?: RegionGroup,
  overrideNationality?: string,
): PortraitVisuals {
  const region = overrideRegion ?? base.region ?? inferRegionFromNationality(base.nationalityLabel);
  const skinTone = pickWeighted(SKIN_WEIGHTS_BY_REGION[region], rng);
  const hairStyle = rollHairStyle(gender, region, base.headwear, rng);
  const hairColor = rollHairColor(region, base.ageGroup, rng);
  const facialHair =
    gender === 'male' && base.ageGroup !== 'child' ? base.facialHair || rng() < 0.45 : false;

  let companion: CompanionVisuals | undefined = base.companion;
  if (companion) {
    const compGender: Gender = companion.gender ?? (gender === 'male' ? 'female' : 'male');
    const compSkin = pickWeighted(SKIN_WEIGHTS_BY_REGION[region], rng);
    const compHairStyle = rollHairStyle(compGender, region, companion.headwear, rng);
    const compHairColor = rollHairColor(region, companion.ageGroup, rng);
    companion = {
      ...companion,
      gender: compGender,
      skinTone: compSkin,
      hairStyle: compHairStyle,
      hairColor: compHairColor,
    };
  }

  return {
    ...base,
    nationalityLabel: overrideNationality ?? base.nationalityLabel,
    region,
    skinTone,
    hairStyle,
    hairColor,
    facialHair,
    companion,
  };
}

const FIXED_SETTING_ARCHETYPES = new Set<string>([
  'sister_catherine',
  'kodiak_convict',
  'sterling_vip',
  'harpreet_trucker',
  'aris_virologist',
  'dr_okonkwo',
  'col_reyes',
]);

function replacePairNames(
  text: string,
  oldPrimary: string,
  newPrimary: string,
  oldCompanion: string,
  newCompanion: string,
): string {
  const pRegex = new RegExp(`\\b${oldPrimary}\\b`, 'g');
  const cRegex = new RegExp(`\\b${oldCompanion}\\b`, 'g');
  return text
    .replace(pRegex, '__PRIMARY__')
    .replace(cRegex, newCompanion)
    .replace(/__PRIMARY__/g, newPrimary);
}

function getBasePairTokens(archetypeId: string): {
  primary: string;
  companion: string;
  primaryGender: Gender;
  companionGender: Gender;
} | null {
  switch (archetypeId) {
    case 'elena_child_trap':
      return { primary: 'Sora', companion: 'Min', primaryGender: 'female', companionGender: 'female' };
    case 'amina_kofi':
      return { primary: 'Amina', companion: 'Kofi', primaryGender: 'female', companionGender: 'male' };
    case 'wei_mei_elders':
      return { primary: 'Mei', companion: 'Arthur', primaryGender: 'female', companionGender: 'male' };
    case 'nadia_tarek_couple':
      return { primary: 'Nadia', companion: 'Tarek', primaryGender: 'female', companionGender: 'male' };
    case 'darya_pavel_belarus':
      return { primary: 'Darya', companion: 'Pavel', primaryGender: 'female', companionGender: 'male' };
    case 'carlos_sofia':
      return { primary: 'Carlos', companion: 'Sofia', primaryGender: 'male', companionGender: 'female' };
    case 'layla_omar':
      return { primary: 'Layla', companion: 'Omar', primaryGender: 'female', companionGender: 'male' };
    default:
      return null;
  }
}

export function resolveDynamicStop(
  archetype: CharacterArchetype,
  variant: TruthVariant,
  stopNumber: number,
  rng: RngFn,
  usedFirstNames: Set<string>,
): ResolvedStop {
  const baseRegion = archetype.visuals.region ?? inferRegionFromNationality(archetype.visuals.nationalityLabel);
  const basePlea = variant.pleaOverride ?? archetype.plea;

  // Dynamic 2-seat family pairing across regional culture pools
  const pairSpec = getBasePairTokens(archetype.id);
  if (archetype.seatsRequired === 2 && pairSpec) {
    const candidateRegions: readonly RegionGroup[] = [
      'african',
      'middle_eastern',
      'east_asian',
      'latam',
      'european',
      'south_asian',
    ];
    const pickedRegion =
      archetype.visuals.headwear === 'hijab'
        ? pickOne(['middle_eastern', 'south_asian', 'african'] as const, rng)
        : pickOne(candidateRegions, rng);
    const culture = REGION_PROFILES[pickedRegion];
    const nationality = pickOne(culture.nationalities, rng);

    const pPool =
      pairSpec.primaryGender === 'male' ? culture.maleFirstNames : culture.femaleFirstNames;
    const cPool =
      pairSpec.companionGender === 'male' ? culture.maleFirstNames : culture.femaleFirstNames;

    const freshPrimaries = pPool.filter((n) => !usedFirstNames.has(n));
    const newPrimary = pickOne(freshPrimaries.length > 0 ? freshPrimaries : pPool, rng);
    usedFirstNames.add(newPrimary);

    const freshCompanions = cPool.filter((n) => n !== newPrimary && !usedFirstNames.has(n));
    const newCompanion = pickOne(freshCompanions.length > 0 ? freshCompanions : cPool, rng);
    usedFirstNames.add(newCompanion);

    const surname = pickOne(culture.surnames, rng);
    const pairedName =
      archetype.id === 'elena_child_trap'
        ? `${newPrimary} & Little ${newCompanion}`
        : `${newPrimary} & ${newCompanion} ${surname}`;

    const eyeShape = pickWeighted(culture.eyeShapes, rng);
    const compEyeShape = pickWeighted(culture.eyeShapes, rng);

    const baseVisuals: PortraitVisuals = {
      ...archetype.visuals,
      eyeShape,
      companion: archetype.visuals.companion
        ? {
            ...archetype.visuals.companion,
            gender: pairSpec.companionGender,
            eyeShape: compEyeShape,
            relationLabel:
              archetype.id === 'darya_pavel_belarus' ||
              archetype.id === 'carlos_sofia' ||
              archetype.id === 'layla_omar'
                ? newCompanion
                : archetype.visuals.companion.relationLabel,
          }
        : undefined,
    };

    const visuals = rollPortraitVisuals(baseVisuals, archetype.gender, rng, pickedRegion, nationality);

    const sub = (txt: string) =>
      replacePairNames(txt, pairSpec.primary, newPrimary, pairSpec.companion, newCompanion)
        .replace(/\bMinsk\b/g, 'Sector 4')
        .replace(/\bBrest\b/g, 'the northern');

    const updatedVariant: TruthVariant = {
      ...variant,
      clues: [sub(variant.clues[0]), sub(variant.clues[1])],
      bioScan: {
        ...variant.bioScan,
        detail: sub(variant.bioScan.detail),
      },
      cargoScan: {
        ...variant.cargoScan,
        detail: sub(variant.cargoScan.detail),
      },
      truthSummary: sub(variant.truthSummary),
    };

    return {
      stopNumber,
      archetypeId: archetype.id,
      name: pairedName,
      gender: archetype.gender,
      role: sub(archetype.role),
      seatCode: archetype.seatCode,
      seatsRequired: archetype.seatsRequired,
      nationalityLabel: nationality,
      plea: sub(basePlea),
      visuals,
      truth: updatedVariant,
    };
  }

  // Gender-locked Solo Identity + Weighted Skin/Hair Variation
  if (FIXED_SETTING_ARCHETYPES.has(archetype.id)) {
    const visuals = rollPortraitVisuals(archetype.visuals, archetype.gender, rng, baseRegion);
    return {
      stopNumber,
      archetypeId: archetype.id,
      name: archetype.name,
      gender: archetype.gender,
      role: archetype.role,
      seatCode: archetype.seatCode,
      seatsRequired: archetype.seatsRequired,
      nationalityLabel: visuals.nationalityLabel,
      plea: basePlea,
      visuals,
      truth: variant,
    };
  }

  // Keep culturally bound headwear/cities coherent while varying names & regional diversity
  const culture = REGION_PROFILES[baseRegion];
  const firstPool =
    archetype.gender === 'male' ? culture.maleFirstNames : culture.femaleFirstNames;
  const availableFirsts = firstPool.filter((n) => !usedFirstNames.has(n));
  const firstName = pickOne(availableFirsts.length > 0 ? availableFirsts : firstPool, rng);
  usedFirstNames.add(firstName);
  const surname = pickOne(culture.surnames, rng);

  const nationality =
    archetype.id === 'mateusz_mechanic' || archetype.id === 'rafi_journalist'
      ? archetype.visuals.nationalityLabel
      : pickOne(culture.nationalities, rng);

  const displayName =
    archetype.id === 'tomas_boy'
      ? `${firstName} ${surname} (Age 10)`
      : archetype.id === 'diego_riot'
        ? `Sgt. ${firstName} ${surname}`
        : `${firstName} ${surname}`;

  const visuals = rollPortraitVisuals(
    {
      ...archetype.visuals,
      eyeShape: pickWeighted(culture.eyeShapes, rng),
    },
    archetype.gender,
    rng,
    baseRegion,
    nationality,
  );

  return {
    stopNumber,
    archetypeId: archetype.id,
    name: displayName,
    gender: archetype.gender,
    role: archetype.role,
    seatCode: archetype.seatCode,
    seatsRequired: archetype.seatsRequired,
    nationalityLabel: nationality,
    plea: basePlea,
    visuals,
    truth: variant,
  };
}
