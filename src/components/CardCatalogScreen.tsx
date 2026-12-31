import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Heart,
  Layers,
  Search,
  Shield,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { CustomDeckPreset } from '../game/cards';
import {
  CHARACTER_COLOR_MAP,
  CHARACTER_SKILLS,
  CharacterConfig,
  CharacterRole,
  ROLE_META,
  SKILL_MAP,
  getDefaultCharacters,
} from '../game/characters';
import {
  AEGIS_TEAM_RATIO,
  ATTACK_ATK_RATIO,
  ATTACK_DEF_RATIO,
  CHEER_ATK_BUFF,
  COMMAND_ATK_BUFF,
  HEAL_POWER_MULT,
  HEAL_SPD_RATIO,
  MAX_ATK_BUFF,
  MIN_AEGIS_SHIELD,
  MIN_ATTACK_DAMAGE,
  MIN_HEAL_GAIN,
  MIN_SHIELD_GAIN,
  SANCTUARY_FLAT_SHIELD,
  SANCTUARY_TEAM_RATIO,
  SHIELD_DEF_RATIO,
  SHIELD_POWER_MULT,
  SKILL_CARDS,
  SKILL_CARD_MAP,
  SkillCardDef,
  SkillCardRarity,
  THRUST_DEF_RATIO,
  getAverageSkillCardCost,
  getBattleStartActorStats,
  getCardDisplayRange,
} from '../game/skillCards';
import { CardPictogram } from '../game/pictograms';
import { sound } from '../game/sound';
import { CardType, MatchStats } from '../game/types';
import { ConsoleBottomBar, ConsoleNavTab } from './ConsoleBottomBar';
import {
  SkillCardDetailPopover,
  getCardNumericSummary,
  useCardDetailPreview,
} from './SkillCardDetailPopover';

interface CardCatalogScreenProps {
  activePreset: CustomDeckPreset;
  activeFormationName?: string;
  activeFormationIcon?: string;
  activeFormationBadge?: string;
  characters?: CharacterConfig[];
  stats: MatchStats;
  initialCategory?: null | 'all' | CardType;
  onNavigateTab: (tab: ConsoleNavTab) => void;
  onOpenDeckEditor: () => void;
  onUiClick?: () => void;
}

type ArchiveView = 'hub' | 'cards' | 'characters' | 'rules';
type RoleFilter = 'all' | CharacterRole;
type CostFilter = 'all' | 0 | 1 | 2 | 3;
type RarityFilter = 'all' | SkillCardRarity;

const RARITY_COLOR: Record<SkillCardRarity, string> = {
  N: '#C8BFA8',
  R: '#72C2F0',
  SR: '#FFE07A',
};

const ROLE_GLOW: Record<
  CharacterRole | 'any',
  { border: string; bg: string; text: string; short: string; label: string }
> = {
  attacker: {
    border: '#D94D43',
    bg: 'rgba(130, 32, 26, 0.45)',
    text: '#FF9E92',
    short: '攻',
    label: '攻撃',
  },
  defender: {
    border: '#3E8EC4',
    bg: 'rgba(24, 72, 112, 0.45)',
    text: '#93D4FF',
    short: '防',
    label: '防御',
  },
  supporter: {
    border: '#54C268',
    bg: 'rgba(26, 98, 48, 0.45)',
    text: '#A2F5AE',
    short: '支',
    label: '支援',
  },
  tactician: {
    border: '#9D5CD9',
    bg: 'rgba(72, 34, 118, 0.45)',
    text: '#DFB6FF',
    short: '戦',
    label: '戦術',
  },
  any: {
    border: '#C9A86A',
    bg: 'rgba(92, 68, 32, 0.45)',
    text: '#FFE09E',
    short: '汎',
    label: '汎用',
  },
};

const ALLY_AOE_CARD_IDS = new Set(['sc_aegis', 'sc_sanctuary', 'sc_cheer']);
const ROLE_ORDER: CharacterRole[] = ['attacker', 'defender', 'supporter', 'tactician'];

const STEPPED_FRAME_CLIP =
  'polygon(14px 0%, calc(100% - 14px) 0%, calc(100% - 14px) 6px, calc(100% - 6px) 6px, calc(100% - 6px) 14px, 100% 14px, 100% calc(100% - 14px), calc(100% - 6px) calc(100% - 14px), calc(100% - 6px) calc(100% - 6px), calc(100% - 14px) calc(100% - 6px), calc(100% - 14px) 100%, 14px 100%, 14px calc(100% - 6px), 6px calc(100% - 6px), 6px calc(100% - 14px), 0% calc(100% - 14px), 0% 14px, 6px 14px, 6px 6px, 14px 6px)';

const PLAQUE_NOTCH_CLIP =
  'polygon(8px 0%, calc(100% - 8px) 0%, calc(100% - 8px) 4px, calc(100% - 4px) 4px, calc(100% - 4px) 8px, 100% 8px, 100% calc(100% - 8px), calc(100% - 4px) calc(100% - 8px), calc(100% - 4px) calc(100% - 4px), calc(100% - 8px) calc(100% - 4px), calc(100% - 8px) 100%, 8px 100%, 8px calc(100% - 4px), 4px calc(100% - 4px), 4px calc(100% - 8px), 0% calc(100% - 8px), 0% 8px, 4px 8px, 4px 4px, 8px 4px)';

const TITLE_RULE_STYLE: React.CSSProperties = {
  background:
    'linear-gradient(90deg, transparent 0%, rgba(220,192,132,0.72) 18%, rgba(235,212,158,0.85) 50%, rgba(220,192,132,0.72) 82%, transparent 100%)',
};

function getTargetLabel(card: SkillCardDef): string {
  if (card.role === 'attacker' || card.role === 'tactician') return '敵1体';
  if (ALLY_AOE_CARD_IDS.has(card.id)) return '味方全員';
  if (card.role === 'defender') return '自身';
  return 'HP割合最低の味方1人';
}

/* Monochrome-warm golden pedestal & dark converging ribbons (matches left big theater panel) */
const AltarIllustrationSvg: React.FC = () => (
  <svg
    viewBox="0 0 600 540"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    className="w-full h-full"
  >
    <defs>
      <radialGradient id="altarGlow" cx="50%" cy="32%" r="36%">
        <stop offset="0%" stopColor="#FFFBE0" stopOpacity="0.98" />
        <stop offset="22%" stopColor="#F5E09B" stopOpacity="0.72" />
        <stop offset="52%" stopColor="#A58240" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#0A0806" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="pedestalRim" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FFF8D2" stopOpacity="1" />
        <stop offset="58%" stopColor="#E4CA86" stopOpacity="0.88" />
        <stop offset="100%" stopColor="#5C492B" stopOpacity="0.1" />
      </radialGradient>
      <linearGradient id="ribbonDark" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#3B352D" />
        <stop offset="50%" stopColor="#1B1713" />
        <stop offset="100%" stopColor="#0E0B09" />
      </linearGradient>
      <linearGradient id="ribbonLight" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stopColor="#1F1A15" />
        <stop offset="55%" stopColor="#594F41" />
        <stop offset="100%" stopColor="#262019" />
      </linearGradient>
    </defs>

    <rect width="600" height="540" fill="#100D0A" />

    {/* Sweeping dark radiating strands behind the glowing core */}
    <g stroke="#080605" strokeWidth="1.5" opacity="0.92">
      <path d="M 280 390 C 210 270, 120 150, 40 20 L 95 20 C 170 140, 230 250, 295 385 Z" fill="url(#ribbonDark)" />
      <path d="M 290 385 C 245 250, 185 120, 130 0 L 185 0 C 230 120, 265 245, 305 380 Z" fill="url(#ribbonLight)" />
      <path d="M 310 385 C 345 245, 395 120, 435 0 L 490 0 C 440 130, 380 260, 325 385 Z" fill="url(#ribbonLight)" />
      <path d="M 322 392 C 390 265, 475 145, 565 18 L 600 65 C 515 180, 420 290, 338 398 Z" fill="url(#ribbonDark)" />
      <path d="M 250 420 C 150 365, 70 300, 0 210 L 0 275 C 75 340, 165 400, 245 445 Z" fill="url(#ribbonLight)" />
      <path d="M 255 445 C 145 420, 65 400, 0 365 L 0 430 C 70 445, 160 460, 245 470 Z" fill="url(#ribbonDark)" />
      <path d="M 350 425 C 440 360, 520 290, 600 205 L 600 268 C 525 335, 440 395, 358 448 Z" fill="url(#ribbonLight)" />
      <path d="M 355 450 C 445 422, 525 398, 600 362 L 600 428 C 525 448, 445 462, 358 474 Z" fill="url(#ribbonDark)" />
      <path d="M 248 475 C 165 490, 85 512, 15 540 L 125 540 C 185 518, 225 502, 262 492 Z" fill="url(#ribbonLight)" />
      <path d="M 352 475 C 435 492, 515 512, 588 540 L 478 540 C 420 518, 378 502, 338 492 Z" fill="url(#ribbonLight)" />
    </g>

    {/* Ambient golden flame bloom */}
    <rect width="600" height="540" fill="url(#altarGlow)" />

    {/* Stylized luminous flame/branch burst above pedestal */}
    <g opacity="0.92">
      <path
        d="M 300 336 C 296 275, 250 220, 232 145 C 258 190, 286 228, 298 278 C 292 212, 288 150, 298 85 C 306 142, 310 198, 304 260 C 318 205, 344 162, 368 122 C 350 185, 326 232, 312 288 C 334 252, 362 218, 386 196 C 356 250, 328 292, 308 338 Z"
        fill="#FFF6CF"
        opacity="0.88"
      />
      <path
        d="M 300 336 C 292 286, 268 238, 258 182 C 276 218, 292 252, 300 296 C 308 242, 326 195, 346 156 C 334 212, 318 268, 305 336 Z"
        fill="#FFFFFF"
        opacity="0.9"
      />
    </g>

    {/* Mechanical circular pedestal base */}
    <g transform="translate(300, 410)">
      <path d="M -98 115 L -84 -55 L 84 -55 L 98 115 Z" fill="#1C1915" stroke="#4F473C" strokeWidth="2" />
      <path d="M -72 -55 L -78 115 M -42 -55 L -44 115 M 0 -55 L 0 115 M 42 -55 L 44 115 M 72 -55 L 78 115" stroke="#3D362D" strokeWidth="3" />
      <ellipse cx="0" cy="-54" rx="86" ry="20" fill="#2B2620" stroke="#7D6C4F" strokeWidth="2.5" />
      <ellipse cx="0" cy="-58" rx="68" ry="14" fill="url(#pedestalRim)" />
      <ellipse cx="0" cy="-58" rx="44" ry="8" fill="#FFFFFF" opacity="0.95" />
      <rect x="-92" y="-14" width="184" height="10" rx="2" fill="#2E2922" stroke="#5A5042" strokeWidth="1.5" />
      <rect x="-102" y="26" width="204" height="12" rx="2" fill="#221E19" stroke="#50473B" strokeWidth="1.5" />
      <rect x="-112" y="68" width="224" height="14" rx="2" fill="#1A1612" stroke="#463E34" strokeWidth="1.5" />
    </g>

    {/* Subtle vignette & film scratches */}
    <g opacity="0.16" stroke="#E8DEC6" strokeWidth="0.7">
      <line x1="112" y1="0" x2="114" y2="540" />
      <line x1="478" y1="0" x2="475" y2="540" />
    </g>
    <rect width="600" height="540" fill="none" stroke="#000" strokeWidth="24" opacity="0.45" />
  </svg>
);

/* Warm sepia archive desk & shelves room (matches right-bottom panel of reference) */
const ArchiveRoomSvg: React.FC = () => (
  <svg
    viewBox="0 0 560 280"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    className="w-full h-full"
  >
    <defs>
      <linearGradient id="roomWall" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#3B2E22" />
        <stop offset="45%" stopColor="#261C14" />
        <stop offset="100%" stopColor="#140E0A" />
      </linearGradient>
      <linearGradient id="winBeam" x1="0%" y1="0%" x2="75%" y2="100%">
        <stop offset="0%" stopColor="#FFF4D8" stopOpacity="0.65" />
        <stop offset="40%" stopColor="#D9BC8C" stopOpacity="0.24" />
        <stop offset="100%" stopColor="#241910" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="deskTop" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#5C4430" />
        <stop offset="55%" stopColor="#38281B" />
        <stop offset="100%" stopColor="#1E140E" />
      </linearGradient>
    </defs>

    <rect width="560" height="280" fill="url(#roomWall)" />

    {/* Bright left window */}
    <polygon points="0,12 108,28 108,162 0,185" fill="#EDE0C2" opacity="0.78" />
    <line x1="54" y1="20" x2="54" y2="174" stroke="#36281C" strokeWidth="6" />
    <line x1="0" y1="100" x2="108" y2="96" stroke="#36281C" strokeWidth="5" />

    {/* Hanging rafters & warm light bulb */}
    <path d="M 140 0 L 175 130 M 280 0 L 295 110 M 430 0 L 405 150" stroke="#1B130E" strokeWidth="8" opacity="0.7" />
    <circle cx="298" cy="48" r="14" fill="#FFE7A6" opacity="0.32" />
    <circle cx="298" cy="48" r="4" fill="#FFF7DC" />

    {/* Right-side library shelves */}
    <g fill="#2A1F16" stroke="#4B3828" strokeWidth="1.5">
      <rect x="385" y="18" width="160" height="190" />
      <line x1="385" y1="62" x2="545" y2="62" />
      <line x1="385" y1="108" x2="545" y2="108" />
      <line x1="385" y1="154" x2="545" y2="154" />
    </g>
    {/* Binders/books on shelves */}
    <g fill="#6E543A" opacity="0.7">
      <rect x="396" y="30" width="10" height="32" />
      <rect x="410" y="35" width="14" height="27" fill="#52402F" />
      <rect x="428" y="28" width="9" height="34" fill="#826546" />
      <rect x="444" y="33" width="12" height="29" />
      <rect x="462" y="26" width="11" height="36" fill="#463527" />
      <rect x="480" y="34" width="16" height="28" fill="#77593C" />
      <rect x="400" y="74" width="12" height="34" fill="#594330" />
      <rect x="416" y="70" width="9" height="38" fill="#8A6C4B" />
      <rect x="432" y="76" width="15" height="32" fill="#4A3829" />
      <rect x="456" y="72" width="11" height="36" fill="#6F5439" />
      <rect x="478" y="78" width="18" height="30" fill="#56412E" />
      <rect x="402" y="122" width="14" height="32" fill="#7E6142" />
      <rect x="424" y="118" width="10" height="36" fill="#4C3A2B" />
      <rect x="442" y="124" width="16" height="30" fill="#624B36" />
    </g>

    {/* Wooden brick back wall lines */}
    <g stroke="#4E3B2B" strokeWidth="1" opacity="0.35">
      <line x1="120" y1="45" x2="380" y2="45" />
      <line x1="120" y1="75" x2="380" y2="75" />
      <line x1="120" y1="105" x2="380" y2="105" />
      <line x1="120" y1="135" x2="380" y2="135" />
    </g>

    {/* Perspective study desk with scattered archive papers/cards */}
    <polygon points="0,192 225,172 440,218 465,280 0,280" fill="url(#deskTop)" stroke="#70553B" strokeWidth="2" />
    <g transform="translate(152,196) rotate(-8)">
      <rect width="74" height="44" fill="#D9CCB2" opacity="0.88" rx="2" />
      <line x1="10" y1="14" x2="64" y2="14" stroke="#6B5A45" strokeWidth="2" />
      <line x1="10" y1="24" x2="54" y2="24" stroke="#6B5A45" strokeWidth="2" />
      <line x1="10" y1="34" x2="46" y2="34" stroke="#6B5A45" strokeWidth="2" />
    </g>
    <g transform="translate(242,208) rotate(12)">
      <rect width="58" height="38" fill="#E6DAC0" opacity="0.82" rx="2" />
      <rect x="8" y="8" width="20" height="22" fill="#8C6D46" opacity="0.45" />
    </g>

    {/* Diagonal warm light beam from window */}
    <polygon points="0,12 108,28 395,280 0,280" fill="url(#winBeam)" />

    {/* Soft desk reel/archive box silhouette on far left */}
    <ellipse cx="44" cy="216" rx="26" ry="26" fill="#231A13" stroke="#69513B" strokeWidth="3" />
    <circle cx="44" cy="216" r="10" fill="#463526" />
  </svg>
);

/* Vintage dual-reel film projector (matches bottom-right corner of reference) */
const FilmProjectorSvg: React.FC = () => (
  <svg viewBox="0 0 220 200" fill="none" aria-hidden="true" className="w-full h-full drop-shadow-[0_12px_20px_rgba(0,0,0,0.92)]">
    {/* Back reel */}
    <g transform="translate(96, 50)">
      <circle r="34" fill="#3A2D22" stroke="#85684A" strokeWidth="4" />
      <circle r="24" fill="#231A13" stroke="#6A5138" strokeWidth="1.5" />
      <circle r="6" fill="#A6865F" />
      <line x1="-22" y1="0" x2="22" y2="0" stroke="#5A4531" strokeWidth="5" />
      <line x1="0" y1="-22" x2="0" y2="22" stroke="#5A4531" strokeWidth="5" />
    </g>
    {/* Front larger reel */}
    <g transform="translate(152, 46)">
      <circle r="40" fill="#4B3A2A" stroke="#9B7955" strokeWidth="4.5" />
      <circle r="29" fill="#271D15" stroke="#75593E" strokeWidth="1.5" />
      <circle cx="0" cy="-16" r="6.5" fill="#120D0A" />
      <circle cx="14" cy="8" r="6.5" fill="#120D0A" />
      <circle cx="-14" cy="8" r="6.5" fill="#120D0A" />
      <circle r="6.5" fill="#C49E6B" />
    </g>
    {/* Projector arms */}
    <path d="M 96 52 L 106 96 M 152 46 L 136 96" stroke="#6B5138" strokeWidth="9" strokeLinecap="round" />
    {/* Projector chassis */}
    <rect x="66" y="88" width="118" height="78" rx="6" fill="#3E3024" stroke="#8D6E4D" strokeWidth="3" />
    <rect x="78" y="100" width="64" height="54" rx="3" fill="#261D15" stroke="#614A34" strokeWidth="2" />
    {/* Vent louvers */}
    <g stroke="#5A4531" strokeWidth="3">
      <line x1="88" y1="112" x2="132" y2="112" />
      <line x1="88" y1="122" x2="132" y2="122" />
      <line x1="88" y1="132" x2="132" y2="132" />
      <line x1="88" y1="142" x2="132" y2="142" />
    </g>
    {/* Knobs */}
    <circle cx="162" cy="112" r="9" fill="#6F563C" stroke="#B69162" strokeWidth="2" />
    <circle cx="162" cy="138" r="7" fill="#5A442F" stroke="#9B7A52" strokeWidth="1.5" />
    {/* Lens barrel pointing left-up */}
    <path d="M 66 102 L 42 98 L 42 132 L 66 136 Z" fill="#5A4430" stroke="#9C7A52" strokeWidth="2.5" />
    <ellipse cx="42" cy="115" rx="6" ry="17" fill="#2B2118" stroke="#BFA072" strokeWidth="2" />
    <ellipse cx="40" cy="115" rx="3.5" ry="11" fill="#FFF1C2" opacity="0.72" />
    {/* Tripod/base */}
    <rect x="58" y="166" width="136" height="14" rx="2" fill="#2B2017" stroke="#6A5138" strokeWidth="2" />
    <rect x="74" y="180" width="104" height="12" fill="#1C140E" />
  </svg>
);

export const CardCatalogScreen: React.FC<CardCatalogScreenProps> = ({
  activePreset,
  activeFormationName,
  activeFormationIcon,
  activeFormationBadge,
  characters,
  stats,
  onNavigateTab,
  onOpenDeckEditor,
  onUiClick,
}) => {
  const roster = useMemo(
    () => (characters && characters.length > 0 ? characters : getDefaultCharacters()),
    [characters],
  );

  const displayName = activeFormationName ?? activePreset.name;
  const displayIcon = activeFormationIcon ?? activePreset.icon;
  const displayBadge = activeFormationBadge ?? `${roster.length}人`;

  const [view, setView] = useState<ArchiveView>('hub');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [costFilter, setCostFilter] = useState<CostFilter>('all');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string>(SKILL_CARDS[0]?.id ?? '');
  const [selectedCharId, setSelectedCharId] = useState<string>(roster[0]?.id ?? '');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => sound.isMuted());

  const cardDetail = useCardDetailPreview();

  const cardOwnersMap = useMemo(() => {
    const map = new Map<string, Array<{ char: CharacterConfig; count: number }>>();
    for (const c of roster) {
      const counts = new Map<string, number>();
      for (const id of c.skillCardIds) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      for (const [cardId, count] of counts.entries()) {
        const list = map.get(cardId) ?? [];
        list.push({ char: c, count });
        map.set(cardId, list);
      }
    }
    return map;
  }, [roster]);

  const passiveOwnersMap = useMemo(() => {
    const map = new Map<string, CharacterConfig[]>();
    for (const c of roster) {
      const list = map.get(c.skillId) ?? [];
      list.push(c);
      map.set(c.skillId, list);
    }
    return map;
  }, [roster]);

  const roleCardCounts = useMemo(() => {
    const counts: Record<CharacterRole, number> = {
      attacker: 0,
      defender: 0,
      supporter: 0,
      tactician: 0,
    };
    for (const c of SKILL_CARDS) counts[c.role] += 1;
    return counts;
  }, []);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SKILL_CARDS.filter((card) => {
      if (roleFilter !== 'all' && card.role !== roleFilter) return false;
      if (costFilter !== 'all' && card.cost !== costFilter) return false;
      if (rarityFilter !== 'all' && card.rarity !== rarityFilter) return false;
      if (q) {
        const hay = `${card.name} ${card.tag} ${card.description} ${ROLE_GLOW[card.role].label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [roleFilter, costFilter, rarityFilter, searchQuery]);

  const filteredCharacters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roster.filter((c) => {
      if (roleFilter !== 'all' && c.role !== roleFilter) return false;
      if (q) {
        const skillName = SKILL_MAP[c.skillId]?.name ?? '';
        const skillDesc = SKILL_MAP[c.skillId]?.description ?? '';
        const hay = `${c.name} ${c.title} ${ROLE_META[c.role].label} ${skillName} ${skillDesc}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [roster, roleFilter, searchQuery]);

  const selectedCard = useMemo(
    () => SKILL_CARD_MAP[selectedCardId] ?? filteredCards[0] ?? SKILL_CARDS[0],
    [selectedCardId, filteredCards],
  );

  const selectedChar = useMemo(
    () => roster.find((c) => c.id === selectedCharId) ?? filteredCharacters[0] ?? roster[0],
    [roster, selectedCharId, filteredCharacters],
  );

  const handleOpenFormation = () => {
    onUiClick?.();
    onOpenDeckEditor();
  };

  const handleToggleSound = () => {
    const nextMuted = sound.toggleMute();
    setIsMuted(nextMuted);
    if (!nextMuted) sound.select();
  };

  const switchView = (next: ArchiveView) => {
    cardDetail.hideDetail();
    onUiClick?.();
    setView(next);
    setMobileDetailOpen(false);
    if (next === 'hub') {
      setRoleFilter('all');
      setCostFilter('all');
      setRarityFilter('all');
      setSearchQuery('');
    }
  };

  const resetFilters = () => {
    onUiClick?.();
    setRoleFilter('all');
    setCostFilter('all');
    setRarityFilter('all');
    setSearchQuery('');
  };

  const hasActiveFilter =
    roleFilter !== 'all' ||
    costFilter !== 'all' ||
    rarityFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const renderCardDetailContent = (card: SkillCardDef) => {
    const meta = ROLE_GLOW[card.role];
    const summary = getCardNumericSummary(card);
    const owners = cardOwnersMap.get(card.id) ?? [];
    const targetLabel = getTargetLabel(card);
    return (
      <div className="space-y-3">
        <div
          className="relative mx-auto w-[148px] aspect-[3/3.8] rounded-[4px] border-[2px] p-2 flex flex-col justify-between overflow-hidden"
          style={{
            borderColor: meta.border,
            background: `linear-gradient(160deg, ${meta.bg} 0%, #0D1219 65%, #070A0F 100%)`,
            boxShadow: `0 10px 24px rgba(0,0,0,0.78), 0 0 16px ${meta.border}55, inset 0 0 12px rgba(0,0,0,0.78)`,
          }}
        >
          <div className="flex items-center justify-between gap-1 leading-none">
            <span
              className="inline-flex items-center gap-0.5 font-num text-[11px] font-black px-1.5 py-[2px] rounded-[2px] bg-black/80 border"
              style={{ color: '#FFE8A6', borderColor: `${meta.border}AA` }}
            >
              <Zap className="w-2.5 h-2.5" />
              {card.cost}
            </span>
            <div className="flex items-center gap-1 min-w-0">
              <span
                className="font-num text-[10px] font-black"
                style={{ color: RARITY_COLOR[card.rarity] }}
              >
                {card.rarity}
              </span>
              <span className="text-[9.5px] font-bold text-[#F5E8CE] truncate">{card.tag}</span>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center">
            <div
              className="w-[64px] h-[64px] rounded-full border-[1.5px] flex items-center justify-center bg-black/45"
              style={{ borderColor: `${meta.border}AA` }}
            >
              <CardPictogram
                id={card.icon}
                color={meta.text}
                accent="#0D1117"
                className="w-[70%] h-[70%]"
              />
            </div>
          </div>

          <div className="border-t border-white/10 pt-1.5 text-center space-y-0.5">
            <div className="text-[13px] font-black text-[#FFF5DD] leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
              {card.name}
            </div>
            <div className="inline-flex items-center justify-center gap-1 font-num text-[10.5px] font-black text-[#FFE08A] leading-none tabular-nums">
              {card.role === 'defender' ? (
                <Shield className="w-2.5 h-2.5" style={{ color: meta.text }} />
              ) : card.role === 'supporter' && card.id !== 'sc_cheer' ? (
                <Heart className="w-2.5 h-2.5" style={{ color: meta.text }} />
              ) : (
                <Swords className="w-2.5 h-2.5" style={{ color: meta.text }} />
              )}
              {getCardDisplayRange(card).shortLabel}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-[2px] border border-white/10 bg-black/45 py-1 px-1">
            <div className="text-[8.5px] font-bold text-[#9AA6B2]">ロール</div>
            <div className="text-[10.5px] font-black" style={{ color: meta.text }}>
              {meta.label}
            </div>
          </div>
          <div className="rounded-[2px] border border-white/10 bg-black/45 py-1 px-1">
            <div className="text-[8.5px] font-bold text-[#9AA6B2]">対象</div>
            <div className="text-[9.5px] font-black text-[#FAF0D8] leading-tight">
              {targetLabel}
            </div>
          </div>
          <div className="rounded-[2px] border border-white/10 bg-black/45 py-1 px-1">
            <div className="text-[8.5px] font-bold text-[#9AA6B2]">ヒット</div>
            <div className="font-num text-[10.5px] font-black text-[#FFE8A6]">
              {card.hits}回
            </div>
          </div>
        </div>

        <div className="rounded-[3px] border border-[#9E7A4C]/55 bg-black/55 p-2 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[9.5px] font-bold">
            <span className="text-[#9AB5C4]">{summary.label}</span>
            <span className="font-num font-black text-[#FFE08A] text-right">{summary.range}</span>
          </div>
          <p className="text-[10.5px] font-medium text-[#ECE3D0] leading-relaxed border-t border-white/10 pt-1">
            {card.description}
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-black text-[#D4B882]">
            <span>搭載中のキャラクター</span>
            <span className="font-num text-[#9AC9C7]">{owners.length}人</span>
          </div>
          {owners.length === 0 ? (
            <div className="rounded-[2px] border border-dashed border-white/15 bg-black/30 px-2 py-1.5 text-[10px] text-[#8F9BA6] text-center">
              現在デッキに未搭載
            </div>
          ) : (
            <div className="flex flex-wrap gap-1">
              {owners.map(({ char, count }) => {
                const col = CHARACTER_COLOR_MAP[char.color];
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => {
                      onUiClick?.();
                      setSelectedCharId(char.id);
                      setView('characters');
                    }}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border border-[#755A38] bg-[#16120E] hover:border-[#FFE08A] text-[10px] font-bold text-[#F5E8CE] cursor-pointer transition-colors"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${col.softHex}B0` }}
                    >
                      <CardPictogram
                        id={char.icon}
                        color={col.borderHex}
                        accent="#0D1117"
                        className="w-2.5 h-2.5"
                      />
                    </span>
                    <span>{char.name}</span>
                    <span className="font-num text-[#FFE08A]">×{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCharacterDetailContent = (char: CharacterConfig) => {
    const col = CHARACTER_COLOR_MAP[char.color];
    const glow = ROLE_GLOW[char.role];
    const passive = SKILL_MAP[char.skillId];
    const avgCost = getAverageSkillCardCost(char.skillCardIds);
    const deckCards = char.skillCardIds
      .map((id, idx) => ({ card: SKILL_CARD_MAP[id], key: `${char.id}_${id}_${idx}` }))
      .filter((x): x is { card: SkillCardDef; key: string } => Boolean(x.card));

    return (
      <div className="space-y-2.5">
        <div
          className="rounded-[4px] border-[2px] p-2.5 flex items-center gap-2.5"
          style={{
            borderColor: glow.border,
            background: `linear-gradient(155deg, ${glow.bg} 0%, #0D1219 70%, #070A0F 100%)`,
          }}
        >
          <div
            className="w-12 h-12 rounded-full border-[1.5px] flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${col.softHex}33`, borderColor: glow.border }}
          >
            <CardPictogram
              id={char.icon}
              color={col.borderHex}
              accent="#0D1117"
              className="w-[72%] h-[72%]"
            />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className="text-[9.5px] font-black px-1.5 py-[1px] rounded-[2px] bg-black/80 border"
                style={{ color: glow.text, borderColor: `${glow.border}AA` }}
              >
                {ROLE_META[char.role].label}
              </span>
              <span className="font-num text-[9.5px] font-bold text-[#CFC0A3]">
                NO.{String(char.slotNumber).padStart(2, '0')}
              </span>
            </div>
            <div className="text-[15px] font-black text-[#FFF5DD] leading-tight truncate">
              {char.name}
            </div>
            <div className="text-[10px] font-bold text-[#CBB894] truncate">{char.title}</div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1 text-center">
          {[
            { label: 'HP', value: char.stats.hp, color: '#9CE8A9' },
            { label: 'ATK', value: char.stats.atk, color: '#FF9E92' },
            { label: 'DEF', value: char.stats.def, color: '#93D4FF' },
            { label: 'SPD', value: char.stats.spd, color: '#FFE08A' },
          ].map((s) => (
            <div key={s.label} className="rounded-[2px] border border-white/10 bg-black/45 py-1">
              <div className="font-num text-[8.5px] font-bold text-[#8E9BA8]">{s.label}</div>
              <div className="font-num text-[13.5px] font-black leading-tight" style={{ color: s.color }}>
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {passive && (
          <div className="rounded-[3px] border border-[#9E7A4C]/55 bg-black/55 p-2 space-y-0.5">
            <div className="flex items-center gap-1 text-[10px] font-black text-[#FFE08A]">
              <Sparkles className="w-3 h-3" />
              パッシブ：{passive.name}
            </div>
            <p className="text-[10.5px] text-[#E6DDD0] leading-relaxed">{passive.description}</p>
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-black text-[#D4B882]">
            <span>所持デッキ（{deckCards.length}枚）</span>
            <span className="font-num text-[#9AC9C7]">平均C {avgCost.toFixed(1)}</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {deckCards.map(({ card, key }) => {
              const meta = ROLE_GLOW[card.role];
              const charActorStats = getBattleStartActorStats(char);
              const disp = getCardDisplayRange(card, charActorStats);
              return (
                <button
                  key={key}
                  type="button"
                  {...cardDetail.getBindProps(card, {
                    sourceKey: key,
                    disableClick: true,
                    actorStats: charActorStats,
                  })}
                  onClick={() => {
                    cardDetail.hideDetail();
                    onUiClick?.();
                    setSelectedCardId(card.id);
                    setView('cards');
                  }}
                  className="rounded-[2px] border p-1 text-left flex flex-col justify-between gap-0.5 hover:brightness-120 cursor-pointer"
                  style={{
                    borderColor: meta.border,
                    background: `linear-gradient(160deg, ${meta.bg} 0%, #0D1219 75%, #070A0F 100%)`,
                  }}
                >
                  <div className="flex items-center justify-between font-num text-[8.5px] font-black leading-none">
                    <span className="text-[#FFE8A6]">{card.cost}</span>
                    <span style={{ color: RARITY_COLOR[card.rarity] }}>{card.rarity}</span>
                  </div>
                  <div className="text-[9px] font-black text-[#FFF5DD] truncate leading-tight">
                    {card.name}
                  </div>
                  <div className="font-num text-[7.5px] font-bold text-[#D9D0BF] leading-none tabular-nums truncate">
                    {disp.baseShort}
                    {disp.actualShort !== null && (
                      <span className="text-[#7CF0E6] ml-[1px]">({disp.actualShort})</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  /* ===== Theater 3-Panel Hub inside the hanging projection frame ===== */
  const renderTheaterHub = () => (
    <div className="w-full h-full grid grid-cols-1 landscape-sm:grid-cols-[53.5%_46.5%] lg:grid-cols-[53.5%_46.5%] gap-2 lg:gap-[0.55cqw] p-2 lg:p-[0.6cqw] bg-[#0B0806]">
      {/* LEFT BIG PANEL: スキルカード (matches メインストーリー) */}
      <button
        type="button"
        onClick={() => switchView('cards')}
        className="group relative min-h-[210px] landscape-sm:min-h-0 lg:min-h-0 w-full h-full rounded-[3px] border border-[#4D3B28]/80 hover:border-[#E5C27D] overflow-hidden cursor-pointer text-center transition-all focus:outline-none"
      >
        <div className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.035]">
          <AltarIllustrationSvg />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-black/30 group-hover:bg-black/5 transition-colors" />

        {/* Centered Title framed by delicate golden horizontal rules */}
        <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-4">
          <div className="w-[74%] h-[1.5px] mb-3 landscape-sm:mb-2 lg:mb-[1.2cqh]" style={TITLE_RULE_STYLE} />
          <div className="text-[28px] sm:text-[34px] landscape-sm:text-[24px] lg:text-[3.3cqw] font-black tracking-[0.06em] text-[#EFE4CA] drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)] group-hover:text-[#FFF7DF] transition-colors leading-none">
            スキルカード
          </div>
          <div className="w-[74%] h-[1.5px] mt-3 landscape-sm:mt-2 lg:mt-[1.2cqh]" style={TITLE_RULE_STYLE} />
          <div className="mt-2 landscape-sm:mt-1.5 lg:mt-[1.0cqh] font-num text-[11px] sm:text-[13px] landscape-sm:text-[10.5px] lg:text-[0.86cqw] font-bold tracking-[0.14em] text-[#D8C7A4]/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            全 {SKILL_CARDS.length} 種 · 攻撃 / 防御 / 支援 / 戦術
          </div>
        </div>
      </button>

      {/* RIGHT COLUMN: Two stacked panels */}
      <div className="flex flex-col gap-2 lg:gap-[0.55cqw] min-h-0 h-full">
        {/* RIGHT TOP PANEL: キャラクター (matches 人格ストーリー with 6×2 muted character portraits) */}
        <button
          type="button"
          onClick={() => switchView('characters')}
          className="group relative flex-1 min-h-[140px] landscape-sm:min-h-0 lg:min-h-0 w-full rounded-[3px] border border-[#4D3B28]/80 hover:border-[#E5C27D] overflow-hidden cursor-pointer text-center transition-all focus:outline-none"
        >
          {/* Faint desaturated 6×2 portrait wall echoing 人格ストーリー */}
          <div className="absolute inset-0 grid grid-cols-6 grid-rows-2 gap-[3px] p-[6px] bg-[#120F0C] transition-transform duration-500 ease-out group-hover:scale-[1.03]">
            {roster.slice(0, 12).map((char) => {
              const col = CHARACTER_COLOR_MAP[char.color];
              const roleMeta = ROLE_META[char.role];
              return (
                <div
                  key={char.id}
                  className="rounded-[2px] border border-[#5A4D3C]/65 bg-gradient-to-b from-[#2B241E] via-[#1C1814] to-[#0F0D0B] flex flex-col items-center justify-between p-1 opacity-60 group-hover:opacity-80 transition-opacity overflow-hidden"
                >
                  <div className="w-full h-[6px] bg-[#5E2822]/55 rounded-[1px] flex items-center justify-center">
                    <span className="text-[6px] font-bold text-[#D9C7A3]/70 truncate leading-none">
                      {roleMeta.shortLabel}
                    </span>
                  </div>
                  <div
                    className="w-[70%] aspect-square rounded-full flex items-center justify-center border border-[#7A6B54]/45"
                    style={{ backgroundColor: `${col.softHex}25` }}
                  >
                    <CardPictogram
                      id={char.icon}
                      color="#C8B99E"
                      accent="#14110E"
                      className="w-[72%] h-[72%]"
                    />
                  </div>
                  <div className="w-full text-[7px] font-bold text-[#C8B99E]/70 truncate text-center leading-none">
                    {char.name}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/35 to-black/55 group-hover:via-black/22 transition-colors" />

          <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-3">
            <div className="w-[78%] h-[1.5px] mb-2 landscape-sm:mb-1 lg:mb-[0.9cqh]" style={TITLE_RULE_STYLE} />
            <div className="text-[22px] sm:text-[26px] landscape-sm:text-[18px] lg:text-[2.45cqw] font-black tracking-[0.06em] text-[#EFE4CA] drop-shadow-[0_3px_12px_rgba(0,0,0,0.98)] group-hover:text-[#FFF7DF] transition-colors leading-none">
              キャラクター
            </div>
            <div className="w-[78%] h-[1.5px] mt-2 landscape-sm:mt-1 lg:mt-[0.9cqh]" style={TITLE_RULE_STYLE} />
            <div className="mt-1.5 landscape-sm:mt-1 lg:mt-[0.7cqh] font-num text-[10.5px] sm:text-[12px] landscape-sm:text-[9.5px] lg:text-[0.78cqw] font-bold tracking-[0.12em] text-[#D8C7A4]/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              全 {roster.length} 人 · 能力 / パッシブ / 所持デッキ
            </div>
          </div>
        </button>

        {/* RIGHT BOTTOM PANEL: 効果・パッシブ (matches その他のストーリー with warm sepia study room) */}
        <button
          type="button"
          onClick={() => switchView('rules')}
          className="group relative flex-1 min-h-[140px] landscape-sm:min-h-0 lg:min-h-0 w-full rounded-[3px] border border-[#4D3B28]/80 hover:border-[#E5C27D] overflow-hidden cursor-pointer text-center transition-all focus:outline-none"
        >
          <div className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.03]">
            <ArchiveRoomSvg />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/22 to-black/48 group-hover:via-black/10 transition-colors" />

          <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-3">
            <div className="w-[78%] h-[1.5px] mb-2 landscape-sm:mb-1 lg:mb-[0.9cqh]" style={TITLE_RULE_STYLE} />
            <div className="text-[22px] sm:text-[26px] landscape-sm:text-[18px] lg:text-[2.45cqw] font-black tracking-[0.06em] text-[#EFE4CA] drop-shadow-[0_3px_12px_rgba(0,0,0,0.98)] group-hover:text-[#FFF7DF] transition-colors leading-none">
              効果・パッシブ
            </div>
            <div className="w-[78%] h-[1.5px] mt-2 landscape-sm:mt-1 lg:mt-[0.9cqh]" style={TITLE_RULE_STYLE} />
            <div className="mt-1.5 landscape-sm:mt-1 lg:mt-[0.7cqh] font-num text-[10.5px] sm:text-[12px] landscape-sm:text-[9.5px] lg:text-[0.78cqw] font-bold tracking-[0.12em] text-[#D8C7A4]/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              計算式 · パッシブ全 {CHARACTER_SKILLS.length} 種
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  /* ===== Sub-view 1 & 2: Cards / Characters Archive inside the same projection frame ===== */
  const renderArchiveBrowser = () => (
    <div className="w-full h-full flex flex-col p-2.5 sm:p-3 gap-2 bg-gradient-to-b from-[#130E0B] via-[#0D0A08] to-[#080605] overflow-hidden">
      {/* Sub-view Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8A6A42]/50 pb-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => switchView('hub')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-[#9E784B] bg-[#211710] hover:bg-[#322217] text-[11px] font-black text-[#F2DFB4] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            図鑑トップ
          </button>
          <div className="min-w-0">
            <h2 className="text-[14px] sm:text-[16px] font-black text-[#FAF0D6] truncate leading-tight">
              {view === 'cards'
                ? `スキルカード図鑑（${filteredCards.length}/${SKILL_CARDS.length}）`
                : `キャラクター図鑑（${filteredCharacters.length}/${roster.length}）`}
            </h2>
          </div>
        </div>

        {/* Search & reset */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-[195px]">
            <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9DA9B5]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={view === 'cards' ? 'カード名・タグ・効果' : 'キャラ名・パッシブ'}
              className="w-full pl-7 pr-6 py-1 rounded-[2px] border border-[#755A38] bg-black/60 text-[11px] text-[#FAF0D8] placeholder:text-[#7E8994] focus:outline-none focus:border-[#E5C27D]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#9DA9B5] hover:text-white cursor-pointer"
                aria-label="クリア"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-2 py-1 rounded-[2px] border border-[#7D613B] bg-[#241B12] text-[10px] font-bold text-[#E6CFA0] cursor-pointer whitespace-nowrap"
            >
              解除
            </button>
          )}
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            onUiClick?.();
            setRoleFilter('all');
          }}
          className={[
            'px-2 py-0.5 rounded-[2px] border text-[10px] font-black cursor-pointer',
            roleFilter === 'all'
              ? 'border-[#FFE08A] bg-[#3E3018] text-[#FFE8A6]'
              : 'border-[#4D5A66]/75 bg-black/45 text-[#C8BEB0] hover:border-[#8C7552]',
          ].join(' ')}
        >
          全ロール
        </button>
        {ROLE_ORDER.map((role) => {
          const meta = ROLE_GLOW[role];
          const active = roleFilter === role;
          return (
            <button
              key={role}
              type="button"
              onClick={() => {
                onUiClick?.();
                setRoleFilter(role);
              }}
              className="px-2 py-0.5 rounded-[2px] border text-[10px] font-black cursor-pointer"
              style={{
                borderColor: active ? meta.border : 'rgba(77,90,102,0.75)',
                backgroundColor: active ? meta.bg : 'rgba(0,0,0,0.45)',
                color: active ? '#FFF5DD' : meta.text,
              }}
            >
              {meta.label}
              {view === 'cards' ? ` ${roleCardCounts[role]}` : ''}
            </button>
          );
        })}

        {view === 'cards' && (
          <>
            <span className="hidden sm:inline-block w-px h-3.5 bg-white/15 mx-0.5" />
            {(['all', 0, 1, 2, 3] as CostFilter[]).map((c) => {
              const active = costFilter === c;
              return (
                <button
                  key={`c_${String(c)}`}
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setCostFilter(c);
                  }}
                  className={[
                    'px-1.5 py-0.5 rounded-[2px] border text-[10px] font-num font-black cursor-pointer',
                    active
                      ? 'border-[#7CF0E6] bg-[#16383D] text-[#D9FFFB]'
                      : 'border-[#4D5A66]/75 bg-black/45 text-[#C8BEB0] hover:border-[#8C7552]',
                  ].join(' ')}
                >
                  {c === 'all' ? '全C' : `C${c}`}
                </button>
              );
            })}
            <span className="hidden sm:inline-block w-px h-3.5 bg-white/15 mx-0.5" />
            {(['all', 'N', 'R', 'SR'] as RarityFilter[]).map((r) => {
              const active = rarityFilter === r;
              return (
                <button
                  key={`r_${r}`}
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setRarityFilter(r);
                  }}
                  className="px-1.5 py-0.5 rounded-[2px] border text-[10px] font-num font-black cursor-pointer"
                  style={{
                    borderColor: active
                      ? r === 'all'
                        ? '#FFE08A'
                        : RARITY_COLOR[r]
                      : 'rgba(77,90,102,0.75)',
                    backgroundColor: active ? 'rgba(48,42,32,0.9)' : 'rgba(0,0,0,0.45)',
                    color: r === 'all' ? (active ? '#FFE8A6' : '#C8BEB0') : RARITY_COLOR[r],
                  }}
                >
                  {r === 'all' ? '全レア' : r}
                </button>
              );
            })}
          </>
        )}
      </div>

      {/* Scrollable grid + right detail panel */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_248px] xl:grid-cols-[1fr_275px] gap-2.5 overflow-hidden">
        <div className="min-h-0 overflow-y-auto thin-scroll pr-1">
          {view === 'cards' ? (
            filteredCards.length === 0 ? (
              <div className="h-full min-h-[160px] flex flex-col items-center justify-center gap-2 text-[#9BA6B2]">
                <BookOpen className="w-7 h-7 opacity-50" />
                <span className="text-[12px] font-bold">一致するカードがありません</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {filteredCards.map((card) => {
                  const meta = ROLE_GLOW[card.role];
                  const isSelected = selectedCard?.id === card.id;
                  const ownerCount = cardOwnersMap.get(card.id)?.length ?? 0;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      {...cardDetail.getBindProps(card, {
                        sourceKey: `cat_${card.id}`,
                        disableClick: true,
                      })}
                      onClick={() => {
                        cardDetail.hideDetail();
                        onUiClick?.();
                        setSelectedCardId(card.id);
                        setMobileDetailOpen(true);
                      }}
                      className={[
                        'group relative rounded-[4px] border-[2px] flex flex-col justify-between p-1.5 text-left transition-all overflow-hidden aspect-[3/3.8] cursor-pointer hover:brightness-115',
                        isSelected ? 'ring-[2px] ring-[#7CF0E6]' : '',
                      ].join(' ')}
                      style={{
                        borderColor: isSelected ? '#7CF0E6' : meta.border,
                        background: `linear-gradient(160deg, ${meta.bg} 0%, #0D1219 65%, #070A0F 100%)`,
                        boxShadow: isSelected
                          ? '0 0 14px rgba(108,224,212,0.52), inset 0 0 10px rgba(108,224,212,0.18)'
                          : `0 0 8px ${meta.border}38, inset 0 0 10px rgba(0,0,0,0.72)`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-1 leading-none">
                        <span
                          className="font-num text-[10px] font-black px-1.5 py-[1px] rounded-[2px] bg-black/80 border"
                          style={{ color: '#FFE8A6', borderColor: `${meta.border}AA` }}
                        >
                          {card.cost}
                        </span>
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className="font-num text-[9px] font-black"
                            style={{ color: RARITY_COLOR[card.rarity] }}
                          >
                            {card.rarity}
                          </span>
                          <span className="text-[8.5px] font-bold text-[#F5E8CE] truncate">
                            {card.tag}
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1 text-center">
                        <div
                          className="w-[40px] h-[40px] sm:w-[44px] sm:h-[44px] rounded-full border flex items-center justify-center bg-black/45 group-hover:scale-105 transition-transform"
                          style={{ borderColor: `${meta.border}99` }}
                        >
                          <CardPictogram
                            id={card.icon}
                            color={meta.text}
                            accent="#0D1117"
                            className="w-[70%] h-[70%]"
                          />
                        </div>
                        <div className="text-[11px] font-black text-[#FFF5DD] leading-tight line-clamp-1">
                          {card.name}
                        </div>
                        <div className="font-num text-[9px] font-black text-[#FFE08A] leading-none tabular-nums">
                          {getCardDisplayRange(card).shortLabel}
                        </div>
                      </div>

                      <div className="border-t border-white/10 pt-1 flex items-center justify-between gap-1">
                        <span className="text-[8.5px] font-bold text-[#C8BEB0] truncate">
                          {card.description}
                        </span>
                        <span className="font-num text-[8.5px] font-black shrink-0 px-1 rounded-[2px] bg-black/60 text-[#9CF7EE]">
                          {ownerCount}人
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {filteredCharacters.map((char) => {
                const col = CHARACTER_COLOR_MAP[char.color];
                const glow = ROLE_GLOW[char.role];
                const isSelected = selectedChar?.id === char.id;
                const passive = SKILL_MAP[char.skillId];
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => {
                      onUiClick?.();
                      setSelectedCharId(char.id);
                      setMobileDetailOpen(true);
                    }}
                    className={[
                      'group rounded-[4px] border-[2px] p-1.5 flex flex-col justify-between text-left transition-all overflow-hidden aspect-[3/3.45] cursor-pointer hover:brightness-115',
                      isSelected ? 'ring-[2px] ring-[#FFE08A]' : '',
                    ].join(' ')}
                    style={{
                      borderColor: isSelected ? '#FFE08A' : glow.border,
                      background: `linear-gradient(160deg, ${glow.bg} 0%, #0D1219 65%, #070A0F 100%)`,
                      boxShadow: isSelected
                        ? '0 0 14px rgba(255,224,138,0.45), inset 0 0 10px rgba(0,0,0,0.72)'
                        : `0 0 8px ${glow.border}38, inset 0 0 10px rgba(0,0,0,0.72)`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1 leading-none">
                      <span
                        className="text-[9px] font-black px-1.5 py-[1px] rounded-[2px] bg-black/80 border"
                        style={{ color: glow.text, borderColor: `${glow.border}AA` }}
                      >
                        {ROLE_META[char.role].label}
                      </span>
                      <span className="font-num text-[9px] font-bold text-[#CFC0A3]">
                        NO.{String(char.slotNumber).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1 text-center">
                      <div
                        className="w-[46px] h-[46px] rounded-full border flex items-center justify-center group-hover:scale-105 transition-transform"
                        style={{ backgroundColor: `${col.softHex}2E`, borderColor: `${glow.border}AA` }}
                      >
                        <CardPictogram
                          id={char.icon}
                          color={col.borderHex}
                          accent="#0D1117"
                          className="w-[74%] h-[74%]"
                        />
                      </div>
                      <div className="text-[12px] font-black text-[#FFF5DD] leading-tight">
                        {char.name}
                      </div>
                      <div className="text-[9px] font-bold text-[#C8B99B] truncate max-w-full">
                        {passive?.name ?? char.title}
                      </div>
                    </div>

                    <div className="border-t border-white/10 pt-1 flex items-center justify-between font-num text-[9px] font-black">
                      <span className="text-[#9CE8A9]">HP {char.stats.hp}</span>
                      <span className="text-[#FF9E92]">ATK {char.stats.atk}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail Panel (Desktop) */}
        <aside className="hidden lg:flex flex-col min-h-0 rounded-[3px] border border-[#8A6A42]/65 bg-[#0D1014]/90 p-2.5 overflow-y-auto thin-scroll">
          <div className="text-[10.5px] font-black text-[#FFE08A] border-b border-white/10 pb-1.5 mb-2.5 shrink-0">
            {view === 'cards' ? 'カード詳細' : 'キャラクター詳細'}
          </div>
          {view === 'cards' && selectedCard
            ? renderCardDetailContent(selectedCard)
            : view === 'characters' && selectedChar
            ? renderCharacterDetailContent(selectedChar)
            : null}
        </aside>
      </div>
    </div>
  );

  /* ===== Sub-view 3: Combat Formulas & Passive Skills Encyclopedia ===== */
  const renderRulesView = () => (
    <div className="w-full h-full flex flex-col p-2.5 sm:p-3 gap-2.5 bg-gradient-to-b from-[#130E0B] via-[#0D0A08] to-[#080605] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[#8A6A42]/50 pb-2 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => switchView('hub')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-[#9E784B] bg-[#211710] hover:bg-[#322217] text-[11px] font-black text-[#F2DFB4] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            図鑑トップ
          </button>
          <h2 className="text-[14px] sm:text-[16px] font-black text-[#FAF0D6]">
            効果・パッシブ一覧
          </h2>
        </div>
        <span className="font-num text-[10px] font-bold text-[#C8B99B]">
          COMBAT RULES · {CHARACTER_SKILLS.length} PASSIVES
        </span>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[42%_58%] gap-3 overflow-y-auto thin-scroll pr-1">
        {/* Left: Core rules & exact formulas */}
        <div className="space-y-2.5">
          <div className="rounded-[3px] border border-[#8A6A42]/65 bg-black/50 p-3 space-y-1.5">
            <div className="text-[11.5px] font-black text-[#FFE08A] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              デッキ・手札ルール
            </div>
            <ul className="text-[11px] text-[#E6DDD0] space-y-1 leading-relaxed list-disc pl-4">
              <li>各キャラクターは9枚のデッキから開始時に4枚ドロー</li>
              <li>ターン開始時に1枚ドロー（手札上限は7枚 / 8枚未満）</li>
              <li>手札はコスト昇順（左が低コスト）で自動整列</li>
              <li>使用したカードは捨て札へ移動し、山札が尽きたターン終了時に捨て札から循環</li>
            </ul>
          </div>

          <div className="rounded-[3px] border border-[#8A6A42]/65 bg-black/50 p-3 space-y-1.5">
            <div className="text-[11.5px] font-black text-[#FFE08A] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              戦闘計算式（ゲーム内実数）
            </div>
            <div className="space-y-1.5 text-[10.5px]">
              {[
                {
                  label: '攻撃 / 戦術ダメージ',
                  formula: `基礎威力 + ATK×${Math.round(ATTACK_ATK_RATIO * 100)}% − DEF×${Math.round(ATTACK_DEF_RATIO * 100)}%（最低${MIN_ATTACK_DAMAGE}）`,
                  color: '#FF9E92',
                },
                {
                  label: '貫通攻撃（穿空突き）',
                  formula: `基礎威力 + ATK×${Math.round(ATTACK_ATK_RATIO * 100)}% − DEF×${Math.round(THRUST_DEF_RATIO * 100)}%（防御軽減50%無視）`,
                  color: '#DFB6FF',
                },
                {
                  label: '自身シールド（防御）',
                  formula: `威力×${SHIELD_POWER_MULT} + DEF×${Math.round(SHIELD_DEF_RATIO * 100)}%（最低${MIN_SHIELD_GAIN}・既存より大きい値のみ上書き）`,
                  color: '#93D4FF',
                },
                {
                  label: '全体シールド（不落の誓盾）',
                  formula: `(威力×${SHIELD_POWER_MULT} + DEF×${Math.round(SHIELD_DEF_RATIO * 100)}%)×${Math.round(AEGIS_TEAM_RATIO * 100)}%（最低${MIN_AEGIS_SHIELD}・既存より大きい値のみ上書き）`,
                  color: '#93D4FF',
                },
                {
                  label: '単体回復（支援）',
                  formula: `威力×${HEAL_POWER_MULT} + SPD×${Math.round(HEAL_SPD_RATIO * 100)}%（最低${MIN_HEAL_GAIN}）`,
                  color: '#A2F5AE',
                },
                {
                  label: '全体回復（翠風の加護）',
                  formula: `(威力×${HEAL_POWER_MULT} + SPD×${Math.round(HEAL_SPD_RATIO * 100)}%)×${Math.round(SANCTUARY_TEAM_RATIO * 100)}% ＋ 盾${SANCTUARY_FLAT_SHIELD}（上位上書き）`,
                  color: '#A2F5AE',
                },
                {
                  label: '強化バフ上限',
                  formula: `鼓舞+${CHEER_ATK_BUFF} / 号令+${COMMAND_ATK_BUFF}（累積上限+${MAX_ATK_BUFF}）`,
                  color: '#FFE08A',
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="rounded-[2px] border border-white/10 bg-[#0D1014]/80 px-2 py-1.5"
                >
                  <div className="font-black text-[10px]" style={{ color: row.color }}>
                    {row.label}
                  </div>
                  <div className="font-num text-[10px] text-[#E9DFCE] mt-0.5">{row.formula}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: All 12 passive skills */}
        <div className="rounded-[3px] border border-[#8A6A42]/65 bg-black/50 p-3 space-y-2">
          <div className="text-[11.5px] font-black text-[#FFE08A] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            パッシブスキル一覧（{CHARACTER_SKILLS.length}種）
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {CHARACTER_SKILLS.map((sk) => {
              const meta = ROLE_GLOW[sk.role];
              const owners = passiveOwnersMap.get(sk.id) ?? [];
              return (
                <div
                  key={sk.id}
                  className="rounded-[3px] border p-2 flex flex-col justify-between gap-1 bg-[#0C1014]/90"
                  style={{ borderColor: `${meta.border}99` }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black text-[#FFF5DD] truncate">
                      {sk.name}
                    </span>
                    <span
                      className="text-[8.5px] font-black px-1.5 py-[1px] rounded-[2px] shrink-0"
                      style={{ backgroundColor: meta.bg, color: meta.text }}
                    >
                      {sk.tag}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#DED4C2] leading-snug">{sk.description}</div>
                  {owners.length > 0 && (
                    <div className="text-[9px] text-[#A89A82] truncate pt-0.5 border-t border-white/10">
                      所持：{owners.map((o) => o.name).join('・')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative h-dvh w-full overflow-hidden select-none bg-[#0A0705] text-[#F2E9CE] flex items-center justify-center">
      {/* Dark Vintage Control-Room Background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 38% 36%, rgba(62, 46, 30, 0.28) 0%, rgba(18, 12, 8, 0.96) 65%, #070504 100%)',
        }}
      />

      {/* ===== DESKTOP 16:9 STAGE (faithful reproduction of reference theater layout) ===== */}
      <div className="console-stage relative flex flex-col">
        {/* Background vintage CRT / rack silhouettes */}
        <div className="hidden lg:block pointer-events-none absolute inset-0 overflow-hidden opacity-35">
          {/* Upper wall rack */}
          <div className="absolute left-[38%] top-[0%] w-[19%] h-[8%] border border-[#3E2F21] bg-[#16100B]" />
          <div className="absolute left-[59%] top-[0%] w-[18%] h-[7%] border border-[#3E2F21] bg-[#140E09] grid grid-cols-6 gap-[3px] p-[4px]">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-[#241A12] border border-[#3E2F21]/60" />
            ))}
          </div>
          {/* Lower CRT monitor silhouettes behind console bar */}
          <div className="absolute left-[10%] bottom-[13%] w-[16%] h-[18%] rounded-[3px] border border-[#3D2E20] bg-[#18120D]" />
          <div className="absolute left-[28%] bottom-[12%] w-[24%] h-[20%] rounded-[3px] border border-[#453425] bg-[#140E0A] p-[0.6cqw]">
            <div className="w-full h-full rounded-[4px] border border-[#322519] bg-[#0B0806]" />
          </div>
          <div className="absolute left-[56%] bottom-[13%] w-[15%] h-[16%] rounded-[3px] border border-[#3D2E20] bg-[#16100B]" />
        </div>

        {/* Diagonal Projector Light Beam from bottom-right projector pointing up-left */}
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="hidden lg:block pointer-events-none absolute inset-0 w-full h-full z-0"
        >
          <defs>
            <linearGradient id="projBeam" x1="100%" y1="90%" x2="25%" y2="0%">
              <stop offset="0%" stopColor="#FFEAC2" stopOpacity="0.16" />
              <stop offset="35%" stopColor="#E6C994" stopOpacity="0.09" />
              <stop offset="85%" stopColor="#C4A672" stopOpacity="0.02" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points="1385,680 1395,638 690,115 240,700" fill="url(#projBeam)" />
        </svg>

        {/* ===== DESKTOP HANGING CHAINS & PROJECTION SCREEN ===== */}
        <div className="hidden lg:block absolute inset-0 z-10 pointer-events-none">
          {/* Twin ceiling chains for Main Screen Left bracket */}
          <div
            className="absolute top-0 flex flex-col items-center"
            style={{ left: '13.5%', height: '8.8%' }}
          >
            <div className="w-[4px] flex-1 bg-gradient-to-b from-[#2A2018] via-[#7A6248] to-[#A68458] border-x border-[#17110C]" />
            <div className="w-[2.4cqw] h-[2.4cqw] -mt-[0.5cqh] rounded-full border-[3px] border-[#8A6B47] bg-[#1E160F] shadow-[0_3px_8px_rgba(0,0,0,0.9)]" />
            <div className="w-[4.6cqw] h-[1.4cqh] -mt-[0.6cqh] rounded-[2px] border border-[#B08A5A] bg-gradient-to-b from-[#6A4F34] to-[#362617]" />
          </div>

          {/* Twin ceiling chains for Main Screen Right bracket */}
          <div
            className="absolute top-0 flex flex-col items-center"
            style={{ left: '70.2%', height: '10.6%' }}
          >
            <div className="w-[4px] flex-1 bg-gradient-to-b from-[#2A2018] via-[#7A6248] to-[#A68458] border-x border-[#17110C]" />
            <div className="w-[2.3cqw] h-[2.3cqw] -mt-[0.5cqh] rounded-full border-[3px] border-[#8A6B47] bg-[#1E160F] shadow-[0_3px_8px_rgba(0,0,0,0.9)]" />
            <div className="w-[4.4cqw] h-[1.4cqh] -mt-[0.6cqh] rounded-[2px] border border-[#B08A5A] bg-gradient-to-b from-[#6A4F34] to-[#362617]" />
          </div>

          {/* Hanging MAIN CINEMA SCREEN */}
          <div
            className="pointer-events-auto absolute transition-transform duration-300 ease-out"
            style={{
              left: '2.0%',
              top: '7.6%',
              width: '77.8%',
              height: '66.8%',
              transformOrigin: '0% 50%',
              transform: view === 'hub' ? 'perspective(1900px) rotateY(4deg)' : 'none',
            }}
          >
            {/* Outer stepped antique-bronze frame */}
            <div
              className="w-full h-full p-[0.55cqw] bg-gradient-to-br from-[#B58C5A] via-[#7D5B37] to-[#4A3420] shadow-[0_18px_42px_rgba(0,0,0,0.92)]"
              style={{ clipPath: STEPPED_FRAME_CLIP }}
            >
              <div
                className="w-full h-full p-[0.3cqw] bg-[#17100B]"
                style={{ clipPath: STEPPED_FRAME_CLIP }}
              >
                <div
                  className="w-full h-full border border-[#8E6A40]/70 overflow-hidden bg-[#0A0806]"
                  style={{ clipPath: STEPPED_FRAME_CLIP }}
                >
                  {view === 'hub'
                    ? renderTheaterHub()
                    : view === 'rules'
                    ? renderRulesView()
                    : renderArchiveBrowser()}
                </div>
              </div>
            </div>
          </div>

          {/* ===== RIGHT COLUMN HANGING PLAQUES & CASSETTE DECK ===== */}
          {/* Top Crimson Plaque hanging chains */}
          <div
            className="absolute top-0 w-[3px] bg-gradient-to-b from-[#2A2018] via-[#8F7050] to-[#B58E5E]"
            style={{ left: '84.2%', height: '11.2%' }}
          />
          <div
            className="absolute top-0 w-[3px] bg-gradient-to-b from-[#2A2018] via-[#8F7050] to-[#B58E5E]"
            style={{ left: '92.4%', height: '11.2%' }}
          />

          {/* Top Crimson Hanging Plaque: 編成ノート (matches ダンテのノート) */}
          <button
            type="button"
            onClick={handleOpenFormation}
            title="編成画面を開く"
            className="pointer-events-auto group absolute cursor-pointer transition-transform hover:scale-[1.025]"
            style={{ left: '81.1%', top: '10.6%', width: '14.5%', height: '24.6%' }}
          >
            <div
              className="w-full h-full p-[3px] bg-gradient-to-b from-[#A83A2F] via-[#7A2019] to-[#4A110C] shadow-[0_12px_28px_rgba(0,0,0,0.88)]"
              style={{ clipPath: PLAQUE_NOTCH_CLIP }}
            >
              <div
                className="relative w-full h-full bg-gradient-to-b from-[#6A1C16] via-[#511410] to-[#3B0D0A] border border-[#C29A63]/70 flex flex-col items-center justify-between py-[1.4cqh] px-[0.8cqw]"
                style={{ clipPath: PLAQUE_NOTCH_CLIP }}
              >
                {/* Riveted side rails */}
                <div className="pointer-events-none absolute left-[4px] top-[18%] bottom-[18%] flex flex-col justify-between">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <span key={i} className="w-[4px] h-[4px] rounded-full bg-[#D8B478]/65" />
                  ))}
                </div>
                <div className="pointer-events-none absolute right-[4px] top-[18%] bottom-[18%] flex flex-col justify-between">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <span key={i} className="w-[4px] h-[4px] rounded-full bg-[#D8B478]/65" />
                  ))}
                </div>

                {/* Emblem */}
                <div className="flex-1 min-h-0 flex items-center justify-center">
                  <div className="w-[6.0cqw] h-[6.0cqw] rounded-full border-[2px] border-[#DFC48F]/75 bg-[#360E0B]/70 flex items-center justify-center relative group-hover:border-[#FFE49A] transition-colors">
                    <div className="w-[4.6cqw] h-[4.6cqw] rounded-full border border-dashed border-[#DFC48F]/55 flex items-center justify-center">
                      <Layers className="w-[2.6cqw] h-[2.6cqw] text-[#E8CFA0] group-hover:text-[#FFF1C4]" />
                    </div>
                  </div>
                </div>
                <div className="text-[1.18cqw] font-black tracking-[0.06em] text-[#F5E8CE] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] whitespace-nowrap">
                  編成ノート
                </div>
              </div>
            </div>
          </button>

          {/* Connector hooks between top crimson plaque and 図鑑 plaque */}
          <div className="absolute w-[6px] h-[2.4cqh] bg-[#6E5338]" style={{ left: '84.0%', top: '34.9%' }} />
          <div className="absolute w-[6px] h-[2.4cqh] bg-[#6E5338]" style={{ left: '92.2%', top: '34.9%' }} />

          {/* Middle Horizontal Bronze Plaque: 図鑑 (matches 図鑑 plaque!) */}
          <button
            type="button"
            onClick={() => switchView('hub')}
            title="図鑑トップへ戻る"
            className="pointer-events-auto group absolute cursor-pointer transition-transform hover:scale-[1.025]"
            style={{ left: '81.1%', top: '36.9%', width: '14.5%', height: '8.6%' }}
          >
            <div
              className={[
                'w-full h-full p-[2.5px] shadow-[0_10px_22px_rgba(0,0,0,0.88)]',
                view === 'hub'
                  ? 'bg-gradient-to-b from-[#DFB674] via-[#A17846] to-[#634525]'
                  : 'bg-gradient-to-b from-[#A88352] via-[#755635] to-[#4A341E]',
              ].join(' ')}
              style={{ clipPath: PLAQUE_NOTCH_CLIP }}
            >
              <div
                className="relative w-full h-full bg-gradient-to-b from-[#3A281A] via-[#261A11] to-[#17100B] border border-[#C9A063]/65 flex items-center justify-center px-[0.8cqw] overflow-hidden"
                style={{ clipPath: PLAQUE_NOTCH_CLIP }}
              >
                <FileText className="pointer-events-none absolute left-[0.8cqw] top-1/2 -translate-y-1/2 w-[2.2cqw] h-[2.2cqw] text-[#D8B880]/30 group-hover:text-[#F5D89C]/50 transition-colors" />
                <span className="text-[1.28cqw] font-black tracking-[0.14em] text-[#F5E6C8] group-hover:text-[#FFF4D6] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                  図鑑
                </span>
              </div>
            </div>
          </button>

          {/* Lower Vintage Cassette Deck / Jukebox (matches ジュークボックス) */}
          <button
            type="button"
            onClick={handleToggleSound}
            title={isMuted ? 'サウンドをONにする' : 'サウンドをミュート'}
            className="pointer-events-auto group absolute cursor-pointer transition-transform hover:scale-[1.02]"
            style={{ left: '82.1%', top: '47.5%', width: '13.6%', height: '17.6%' }}
          >
            <div className="w-full h-full rounded-[3px] border-[2px] border-[#968A7A] bg-gradient-to-b from-[#5E5549] via-[#403930] to-[#29241E] p-[0.4cqw] shadow-[0_12px_26px_rgba(0,0,0,0.9)] flex gap-[0.3cqw]">
              {/* CRT cassette window */}
              <div className="relative flex-1 min-w-0 h-full rounded-[2px] border border-[#756A5B] bg-[#14110E] overflow-hidden flex flex-col items-center justify-between p-[0.45cqw]">
                {/* Two cassette reels */}
                <div className="flex items-center justify-center gap-[1.3cqw] w-full pt-[0.2cqh]">
                  <div
                    className={[
                      'w-[2.6cqw] h-[2.6cqw] rounded-full border-[2px] border-[#8B7D69] bg-[#241F19] flex items-center justify-center',
                      !isMuted ? 'anim-vortex-spin' : '',
                    ].join(' ')}
                  >
                    <div className="w-[0.9cqw] h-[0.9cqw] rounded-full border border-[#C4B297] bg-[#0D0B09]" />
                  </div>
                  <div
                    className={[
                      'w-[2.6cqw] h-[2.6cqw] rounded-full border-[2px] border-[#8B7D69] bg-[#241F19] flex items-center justify-center',
                      !isMuted ? 'anim-vortex-spin' : '',
                    ].join(' ')}
                  >
                    <div className="w-[0.9cqw] h-[0.9cqw] rounded-full border border-[#C4B297] bg-[#0D0B09]" />
                  </div>
                </div>

                {/* Centered label */}
                <div className="relative z-10 text-center leading-tight">
                  <div className="text-[1.05cqw] font-black tracking-[0.04em] text-[#F5EDE0] drop-shadow-[0_2px_4px_rgba(0,0,0,1)] whitespace-nowrap">
                    ジュークボックス
                  </div>
                  <div className="inline-flex items-center gap-[0.25cqw] font-num text-[0.65cqw] font-bold text-[#C9BBA4] mt-[0.15cqh]">
                    {isMuted ? (
                      <>
                        <VolumeX className="w-[0.8cqw] h-[0.8cqw] text-[#FF8C7A]" />
                        MUTE
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-[0.8cqw] h-[0.8cqw] text-[#9BE8AE]" />
                        SOUND ON
                      </>
                    )}
                  </div>
                </div>

                {/* Equalizer bar matrix along bottom */}
                <div className="w-full flex items-end justify-between gap-[2px] h-[2.2cqh] opacity-75">
                  {[45, 75, 55, 92, 68, 84, 52, 78, 60, 88, 48, 72].map((h, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t-[1px] bg-[#A59882]"
                      style={{ height: isMuted ? '16%' : `${h}%` }}
                    />
                  ))}
                </div>
              </div>

              {/* Physical tape deck buttons column on the right */}
              <div className="w-[1.5cqw] shrink-0 flex flex-col justify-between py-[0.3cqh]">
                {['▷', '▮', '◁', '▶'].map((sym, i) => (
                  <div
                    key={i}
                    className="flex-1 my-[1px] rounded-[1px] border border-[#7C7162] bg-[#2D2822] flex items-center justify-center text-[0.55cqw] text-[#CFC3AE]"
                  >
                    {sym}
                  </div>
                ))}
              </div>
            </div>
          </button>

          {/* Bottom-Right Vintage Film Projector */}
          <div
            className="pointer-events-none absolute"
            style={{ right: '0.2%', bottom: '12.6%', width: '17.0%', height: '24.2%' }}
          >
            <FilmProjectorSvg />
          </div>
        </div>

        {/* ===== MOBILE & PORTRAIT TABLET LAYOUT (< 1024px) ===== */}
        <div className="lg:hidden relative z-10 flex-1 min-h-0 flex flex-col pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] landscape-sm:pt-[max(0.35rem,env(safe-area-inset-top))] pb-2 landscape-sm:pb-1 gap-2.5 landscape-sm:gap-1.5 overflow-hidden">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => switchView('hub')}
              className="inline-flex items-center gap-2 min-h-[40px] landscape-sm:min-h-[34px] px-3.5 landscape-sm:px-3 py-2 landscape-sm:py-1 rounded-[3px] border border-[#B58C5A] bg-gradient-to-b from-[#3A281A] to-[#1A120C] text-[#F5E6C8] text-[13px] landscape-sm:text-[12px] font-black cursor-pointer"
            >
              <BookOpen className="w-4 h-4 landscape-sm:w-3.5 landscape-sm:h-3.5 text-[#FFE08A]" />
              図鑑
            </button>
            <div className="flex items-center gap-2 landscape-sm:gap-1.5">
              <button
                type="button"
                onClick={handleOpenFormation}
                className="inline-flex items-center gap-1.5 min-h-[40px] landscape-sm:min-h-[34px] px-3 landscape-sm:px-2.5 py-2 landscape-sm:py-1 rounded-[3px] border border-[#A83A2F] bg-[#5C1812] text-[#F5E8CE] text-[12px] landscape-sm:text-[11px] font-black cursor-pointer"
              >
                <Layers className="w-4 h-4 landscape-sm:w-3.5 landscape-sm:h-3.5" />
                編成ノート
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                className="inline-flex items-center justify-center w-10 h-10 landscape-sm:w-[34px] landscape-sm:h-[34px] rounded-[3px] border border-[#8B7F6E] bg-[#2C2620] text-[#E6DAC2] cursor-pointer"
                aria-label="サウンド切替"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-[#FF8C7A]" /> : <Volume2 className="w-4 h-4 text-[#9BE8AE]" />}
              </button>
            </div>
          </div>

          <div
            className="flex-1 min-h-0 rounded-[4px] border-[2px] border-[#9E784B] bg-[#0B0806] overflow-y-auto thin-scroll"
          >
            {view === 'hub'
              ? renderTheaterHub()
              : view === 'rules'
              ? renderRulesView()
              : renderArchiveBrowser()}
          </div>
        </div>

        <ConsoleBottomBar
          activeTab="catalog"
          activeDeckName={displayName}
          activeDeckIcon={displayIcon}
          activeDeckBadge={displayBadge}
          stats={stats}
          shortcutLabel={`編成 ${roster.length}人`}
          shortcutIcon={<Users className="w-5 h-5" />}
          onShortcutClick={handleOpenFormation}
          onActiveDeckClick={handleOpenFormation}
          onSelectTab={(tab) => {
            onUiClick?.();
            onNavigateTab(tab);
          }}
        />
      </div>

      {/* Mobile & Tablet Detail Sheet */}
      {mobileDetailOpen && (view === 'cards' || view === 'characters') && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          onClick={() => setMobileDetailOpen(false)}
        >
          <div
            className="w-full max-w-[380px] max-h-[82dvh] overflow-y-auto rounded-[5px] border-[2px] border-[#C59853] bg-gradient-to-b from-[#1A1F26] to-[#0B0E12] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.9)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2.5">
              <span className="text-[12px] font-black text-[#FFE08A]">
                {view === 'cards' ? 'カード詳細' : 'キャラクター詳細'}
              </span>
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                className="w-8 h-8 -mr-1 -my-1 flex items-center justify-center text-[#C8BEB0] hover:text-white cursor-pointer"
                aria-label="閉じる"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {view === 'cards' && selectedCard
              ? renderCardDetailContent(selectedCard)
              : view === 'characters' && selectedChar
              ? renderCharacterDetailContent(selectedChar)
              : null}
          </div>
        </div>
      )}

      {/* 0.5s Hover Detail Popover */}
      <SkillCardDetailPopover preview={cardDetail.preview} onClose={cardDetail.hideDetail} />
    </div>
  );
};
