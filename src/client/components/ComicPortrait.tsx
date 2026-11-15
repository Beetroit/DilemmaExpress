import type {
  EyeShape,
  HairColor,
  HairStyle,
  Headwear,
  OutfitStyle,
  PortraitVisuals,
  PropType,
  SkinTone,
  VisualTell,
} from '../../shared/engine/types.ts';

interface ComicPortraitProps {
  visuals: PortraitVisuals;
  tell: VisualTell;
  isInfected: boolean;
  bioRevealed: boolean;
  cargoRevealed: boolean;
}

const SKIN_HEX: Record<SkinTone, string> = {
  espresso: '#4a2c1d',
  umber: '#6b3e26',
  bronze: '#8d5534',
  olive: '#b68963',
  ochre: '#c9976b',
  tan: '#d7a982',
  fair: '#eac4a8',
};

const HAIR_HEX: Record<HairColor, string> = {
  black: '#111827',
  dark_brown: '#3b2416',
  chestnut: '#6b3e24',
  auburn: '#8a3324',
  silver: '#cbd5e1',
};

const OUTFIT_HEX: Record<OutfitStyle, string> = {
  medic_coat: '#e2e8f0',
  coveralls: '#334155',
  trench: '#785a40',
  hoodie: '#b45309',
  parka: '#1e3a5f',
  suit: '#18181b',
  vest: '#3f4d3b',
  shawl: '#5b21b6',
};

function renderEyes(shape: EyeShape, dilated: boolean): React.ReactNode {
  const pupilFill = dilated ? '#dc2626' : '#0b0b10';
  const pupilRadius = dilated ? 3.2 : 2.3;

  switch (shape) {
    case 'monolid':
      return (
        <>
          <path d="M47 45 Q52 43 56 46" stroke="#0b0b10" strokeWidth="2.6" fill="none" />
          <path d="M64 46 Q68 43 73 45" stroke="#0b0b10" strokeWidth="2.6" fill="none" />
          <circle cx="52" cy="46" r={pupilRadius} fill={pupilFill} />
          <circle cx="68" cy="46" r={pupilRadius} fill={pupilFill} />
        </>
      );
    case 'hooded':
      return (
        <>
          <path d="M46 42 L57 44" stroke="#0b0b10" strokeWidth="2.8" />
          <path d="M74 42 L63 44" stroke="#0b0b10" strokeWidth="2.8" />
          <ellipse cx="52" cy="46" rx="4.2" ry="2.6" fill="#fff" stroke="#0b0b10" strokeWidth="1.5" />
          <ellipse cx="68" cy="46" rx="4.2" ry="2.6" fill="#fff" stroke="#0b0b10" strokeWidth="1.5" />
          <circle cx="52" cy="46" r={pupilRadius} fill={pupilFill} />
          <circle cx="68" cy="46" r={pupilRadius} fill={pupilFill} />
        </>
      );
    case 'narrow':
      return (
        <>
          <path d="M46 41 L56 43 M74 41 L64 43" stroke="#0b0b10" strokeWidth="2.4" />
          <rect x="48" y="44" width="8" height="3.5" rx="1.5" fill="#fff" stroke="#0b0b10" strokeWidth="1.3" />
          <rect x="64" y="44" width="8" height="3.5" rx="1.5" fill="#fff" stroke="#0b0b10" strokeWidth="1.3" />
          <circle cx="52" cy="45.8" r={pupilRadius - 0.3} fill={pupilFill} />
          <circle cx="68" cy="45.8" r={pupilRadius - 0.3} fill={pupilFill} />
        </>
      );
    case 'wide':
      return (
        <>
          <path d="M46 39 Q52 36 57 40 M63 40 Q68 36 74 39" stroke="#0b0b10" strokeWidth="2.4" fill="none" />
          <circle cx="52" cy="46" r="4.3" fill="#fff" stroke="#0b0b10" strokeWidth="1.6" />
          <circle cx="68" cy="46" r="4.3" fill="#fff" stroke="#0b0b10" strokeWidth="1.6" />
          <circle cx="52" cy="46" r={pupilRadius} fill={pupilFill} />
          <circle cx="68" cy="46" r={pupilRadius} fill={pupilFill} />
        </>
      );
    case 'almond':
    default:
      return (
        <>
          <path d="M46 40 L56 42 M74 40 L64 42" stroke="#0b0b10" strokeWidth="2.5" />
          <path d="M47 46 Q52 42 57 46 Q52 50 47 46 Z" fill="#fff" stroke="#0b0b10" strokeWidth="1.4" />
          <path d="M63 46 Q68 42 73 46 Q68 50 63 46 Z" fill="#fff" stroke="#0b0b10" strokeWidth="1.4" />
          <circle cx="52" cy="46" r={pupilRadius - 0.2} fill={pupilFill} />
          <circle cx="68" cy="46" r={pupilRadius - 0.2} fill={pupilFill} />
        </>
      );
  }
}

function renderHeadwear(headwear: Headwear): React.ReactNode {
  switch (headwear) {
    case 'hijab':
      return (
        <path
          d="M36 56 Q36 22 60 22 Q84 22 84 56 L86 78 L34 78 Z"
          fill="#1e293b"
          stroke="#0b0b10"
          strokeWidth="3.5"
        />
      );
    case 'turban':
      return (
        <path
          d="M37 42 Q37 16 60 16 Q83 16 83 42 Q72 34 60 37 Q48 34 37 42 Z"
          fill="#d97706"
          stroke="#0b0b10"
          strokeWidth="3.5"
        />
      );
    case 'veil':
      return (
        <path
          d="M34 54 Q60 15 86 54 L90 84 L30 84 Z"
          fill="#111827"
          stroke="#0b0b10"
          strokeWidth="3.5"
        />
      );
    case 'beanie':
      return (
        <path
          d="M39 39 Q60 18 81 39 L81 44 L39 44 Z"
          fill="#b91c1c"
          stroke="#0b0b10"
          strokeWidth="3"
        />
      );
    case 'cap':
      return (
        <>
          <path d="M39 39 Q60 20 81 39 Z" fill="#1e293b" stroke="#0b0b10" strokeWidth="3" />
          <path d="M38 39 L88 41 L82 44 L38 42 Z" fill="#0f172a" stroke="#0b0b10" strokeWidth="2.5" />
        </>
      );
    case 'glasses':
      return (
        <>
          <rect x="44" y="41" width="14" height="10" rx="2" fill="rgba(255,255,255,0.18)" stroke="#0b0b10" strokeWidth="2.3" />
          <rect x="62" y="41" width="14" height="10" rx="2" fill="rgba(255,255,255,0.18)" stroke="#0b0b10" strokeWidth="2.3" />
          <path d="M58 45 H62" stroke="#0b0b10" strokeWidth="2.3" />
        </>
      );
    case 'none':
    default:
      return null;
  }
}

function renderProp(prop: PropType, highlighted: boolean): React.ReactNode {
  const glow = highlighted ? '#06b6d4' : '#0b0b10';
  switch (prop) {
    case 'medkit':
      return (
        <g>
          <rect x="38" y="92" width="44" height="32" fill="#e2e8f0" stroke={glow} strokeWidth="3" />
          <path d="M57 99 V117 M48 108 H66" stroke="#e11d48" strokeWidth="5" />
        </g>
      );
    case 'jerrycan':
      return (
        <g>
          <rect x="28" y="88" width="24" height="38" rx="2" fill="#10b981" stroke={glow} strokeWidth="3" />
          <path d="M33 96 H47 M33 106 L47 118" stroke="#0b0b10" strokeWidth="2.5" />
        </g>
      );
    case 'cryo':
      return (
        <g>
          <rect x="66" y="94" width="30" height="24" rx="3" fill="#06b6d4" stroke={glow} strokeWidth="3" />
          <path d="M75 106 H87 M81 100 V112" stroke="#fff" strokeWidth="3" />
        </g>
      );
    case 'wrench':
      return (
        <path
          d="M84 82 L72 118"
          stroke={highlighted ? '#06b6d4' : '#94a3b8'}
          strokeWidth="7"
          strokeLinecap="round"
        />
      );
    case 'shotgun':
      return (
        <rect
          x="26"
          y="92"
          width="68"
          height="9"
          rx="2"
          fill="#1e293b"
          stroke={glow}
          strokeWidth="2.5"
          transform="rotate(-14 60 96)"
        />
      );
    case 'briefcase':
      return (
        <g>
          <rect x="64" y="98" width="30" height="24" rx="2" fill="#713f12" stroke={glow} strokeWidth="3" />
          <rect x="74" y="93" width="10" height="5" fill="none" stroke="#0b0b10" strokeWidth="2.5" />
        </g>
      );
    case 'bag':
      return (
        <rect x="30" y="92" width="22" height="30" rx="4" fill="#475569" stroke={glow} strokeWidth="3" />
      );
    case 'none':
    default:
      return null;
  }
}

function renderHairBack(style: HairStyle, color: string): React.ReactNode {
  switch (style) {
    case 'short_afro':
      return <circle cx="60" cy="40" r="24" fill={color} stroke="#0b0b10" strokeWidth="3.5" />;
    case 'braids':
      return (
        <g>
          <path
            d="M36 42 Q36 18 60 18 Q84 18 84 42 L85 78 L75 78 L75 44 L45 44 L45 78 L35 78 Z"
            fill={color}
            stroke="#0b0b10"
            strokeWidth="3.2"
          />
          <path d="M40 52 V76 M80 52 V76" stroke="#0b0b10" strokeWidth="1.6" strokeDasharray="3 3" />
        </g>
      );
    case 'bob':
      return (
        <path
          d="M37 44 Q37 20 60 20 Q83 20 83 44 L86 64 L34 64 Z"
          fill={color}
          stroke="#0b0b10"
          strokeWidth="3.2"
        />
      );
    case 'long_waves':
      return (
        <path
          d="M35 44 Q36 18 60 18 Q84 18 85 44 L88 82 Q76 80 74 72 L46 72 Q44 80 32 82 Z"
          fill={color}
          stroke="#0b0b10"
          strokeWidth="3.2"
        />
      );
    case 'afro_puff':
      return (
        <g>
          <circle cx="44" cy="24" r="10" fill={color} stroke="#0b0b10" strokeWidth="3" />
          <circle cx="76" cy="24" r="10" fill={color} stroke="#0b0b10" strokeWidth="3" />
        </g>
      );
    case 'bun':
      return <circle cx="60" cy="20" r="10" fill={color} stroke="#0b0b10" strokeWidth="3" />;
    default:
      return null;
  }
}

function renderHairFront(style: HairStyle, color: string): React.ReactNode {
  switch (style) {
    case 'fade':
      return (
        <path
          d="M41 39 Q43 23 60 23 Q77 23 79 39 Q71 31 60 32 Q49 31 41 39 Z"
          fill={color}
          stroke="#0b0b10"
          strokeWidth="2.6"
        />
      );
    case 'buzz':
      return (
        <path
          d="M41 38 Q46 25 60 25 Q74 25 79 38 Q68 33 60 33 Q52 33 41 38 Z"
          fill={color}
          opacity="0.88"
        />
      );
    case 'short_waves':
      return (
        <path
          d="M40 40 Q42 22 60 22 Q78 22 80 40 Q70 30 61 34 Q51 29 40 40 Z"
          fill={color}
          stroke="#0b0b10"
          strokeWidth="2.6"
        />
      );
    case 'short_afro':
      return <path d="M40 37 Q50 28 60 29 Q70 28 80 37 Q70 24 60 24 Q50 24 40 37 Z" fill={color} />;
    case 'braids':
    case 'bob':
    case 'long_waves':
    case 'afro_puff':
    case 'bun':
      return (
        <path
          d="M40 39 Q46 24 60 24 Q74 24 80 39 Q70 31 60 33 Q50 31 40 39 Z"
          fill={color}
          stroke="#0b0b10"
          strokeWidth="2.4"
        />
      );
    case 'none':
    default:
      return null;
  }
}

export function ComicPortrait({
  visuals,
  tell,
  isInfected,
  bioRevealed,
  cargoRevealed,
}: ComicPortraitProps) {
  const skin = bioRevealed && isInfected ? '#84cc16' : SKIN_HEX[visuals.skinTone];
  const coat = OUTFIT_HEX[visuals.outfit];
  const hairColor = HAIR_HEX[visuals.hairColor ?? 'black'];
  const hairStyle = visuals.hairStyle ?? 'none';
  const hasFullCover =
    visuals.headwear === 'hijab' || visuals.headwear === 'veil' || visuals.headwear === 'turban';
  const hasCapOrBeanie = visuals.headwear === 'cap' || visuals.headwear === 'beanie';
  const shiftX = visuals.companion ? -16 : 0;

  const compHairColor = HAIR_HEX[visuals.companion?.hairColor ?? visuals.hairColor ?? 'black'];
  const compHairStyle = visuals.companion?.hairStyle ?? 'none';
  const compFullCover =
    visuals.companion?.headwear === 'hijab' ||
    visuals.companion?.headwear === 'veil' ||
    visuals.companion?.headwear === 'turban';

  return (
    <svg
      viewBox="0 0 140 144"
      className="h-full w-full drop-shadow-[0_6px_0_rgba(11,11,16,0.9)]"
      aria-label={`${visuals.nationalityLabel} survivor portrait`}
    >
      {/* Companion (Family Member) rendered beside/slightly behind */}
      {visuals.companion && (
        <g transform={visuals.companion.ageGroup === 'child' ? 'translate(34, 24) scale(0.76)' : 'translate(32, 4) scale(0.92)'}>
          {visuals.companion.headwear === 'hijab' && (
            <path d="M36 56 Q36 22 60 22 Q84 22 84 56 L86 78 L34 78 Z" fill="#334155" stroke="#0b0b10" strokeWidth="3.5" />
          )}
          {!compFullCover && renderHairBack(compHairStyle, compHairColor)}
          <path d="M26 138 L36 74 Q60 66 84 74 L94 138 Z" fill="#475569" stroke="#0b0b10" strokeWidth="4" />
          <circle cx="60" cy="46" r="19" fill={SKIN_HEX[visuals.companion.skinTone]} stroke="#0b0b10" strokeWidth="4" />
          {!compFullCover && visuals.companion.headwear !== 'beanie' && visuals.companion.headwear !== 'cap' && renderHairFront(compHairStyle, compHairColor)}
          {renderEyes(visuals.companion.eyeShape, Boolean(tell.dilatedEyes && bioRevealed))}
          {visuals.companion.headwear === 'beanie' && (
            <path d="M40 38 Q60 19 80 38 L80 43 L40 43 Z" fill="#f59e0b" stroke="#0b0b10" strokeWidth="3" />
          )}
          {visuals.companion.headwear === 'cap' && (
            <>
              <path d="M40 38 Q60 20 80 38 Z" fill="#1e293b" stroke="#0b0b10" strokeWidth="3" />
              <path d="M39 38 L86 40 L80 43 L39 41 Z" fill="#0f172a" stroke="#0b0b10" strokeWidth="2.5" />
            </>
          )}
        </g>
      )}

      {/* Primary Passenger */}
      <g transform={`translate(${shiftX + 10}, 2)`}>
        {/* Back headwear (Hijab / Veil) or Back Hair */}
        {(visuals.headwear === 'hijab' || visuals.headwear === 'veil') && renderHeadwear(visuals.headwear)}
        {!hasFullCover && renderHairBack(hairStyle, hairColor)}

        {/* Body */}
        <path
          d="M24 138 L35 72 Q60 64 85 72 L96 138 Z"
          fill={coat}
          stroke="#0b0b10"
          strokeWidth="4"
        />
        {/* Noir Half-Shadow */}
        <path d="M60 70 L85 72 L96 138 L64 138 Z" fill="rgba(11,11,16,0.22)" />

        {/* Collar Shadow Tell */}
        {tell.collarShadow && (
          <path d="M46 70 Q60 80 74 70 L70 84 L50 84 Z" fill="#18181b" opacity="0.85" />
        )}

        {/* Head */}
        <circle cx="60" cy="46" r="20" fill={skin} stroke="#0b0b10" strokeWidth="4" />
        <path d="M60 26 A20 20 0 0 1 60 66 Z" fill="rgba(11,11,16,0.16)" />

        {/* Front Hairline */}
        {!hasFullCover && !hasCapOrBeanie && renderHairFront(hairStyle, hairColor)}

        {/* Age Lines */}
        {visuals.ageGroup === 'elder' && (
          <path d="M48 53 L51 56 M72 53 L69 56" stroke="#0b0b10" strokeWidth="1.8" />
        )}

        {/* Facial Hair (Adult males only) */}
        {visuals.facialHair && (
          <path d="M44 52 Q60 68 76 52 L72 62 Q60 70 48 62 Z" fill={hairColor} opacity="0.92" />
        )}

        {/* Eyes & Mouth */}
        {renderEyes(visuals.eyeShape, Boolean(tell.dilatedEyes))}
        <path d="M52 57 Q60 54 68 57" stroke="#0b0b10" strokeWidth="2.8" fill="none" />

        {/* Front Headwear */}
        {visuals.headwear !== 'hijab' && visuals.headwear !== 'veil' && renderHeadwear(visuals.headwear)}

        {/* Visual Tells */}
        {tell.sweating && (
          <path d="M78 36 Q82 42 78 45 Q74 42 78 36 Z" fill="#38bdf8" stroke="#0b0b10" strokeWidth="1.5" />
        )}
        {tell.bloodSpatter && (
          <>
            <circle cx="46" cy="84" r="6" fill="#991b1b" opacity="0.85" />
            <circle cx="54" cy="94" r="3.5" fill="#991b1b" opacity="0.85" />
          </>
        )}
        {tell.bandage === 'arm' && (
          <rect x="28" y="96" width="16" height="10" rx="2" fill="#f8fafc" stroke="#0b0b10" strokeWidth="2" />
        )}
        {tell.bandage === 'neck' && (
          <rect x="52" y="64" width="16" height="9" rx="2" fill="#fecdd3" stroke="#991b1b" strokeWidth="2" />
        )}

        {/* Prop */}
        {renderProp(visuals.prop, cargoRevealed)}

        {/* Bio-Scan Infected Reveal Marker */}
        {bioRevealed && isInfected && (
          <circle
            cx="71"
            cy="68"
            r="9"
            fill="rgba(225, 29, 72, 0.9)"
            stroke="#ffffff"
            strokeWidth="2.2"
          />
        )}
      </g>
    </svg>
  );
}
