import { areSkillCardIdsEqual, sanitizeSkillCardIds } from './skillCards';

export type CharacterRole = 'attacker' | 'defender' | 'supporter' | 'tactician';

export type CharacterColorId =
  | 'crimson'
  | 'amber'
  | 'emerald'
  | 'azure'
  | 'violet'
  | 'slate';

export interface CharacterStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface CharacterRoleMeta {
  id: CharacterRole;
  label: string;
  shortLabel: string;
  badgeEn: string;
  accent: string;
  description: string;
}

export interface CharacterColorMeta {
  id: CharacterColorId;
  label: string;
  hex: string;
  softHex: string;
  borderHex: string;
}

export interface CharacterSkill {
  id: string;
  name: string;
  role: CharacterRole | 'any';
  tag: string;
  description: string;
}

export interface CharacterConfig {
  id: string;
  slotNumber: number; // 1..12
  name: string;
  title: string;
  role: CharacterRole;
  icon: string;
  color: CharacterColorId;
  skillId: string;
  skillCardIds: string[];
  quote: string;
  stats: CharacterStats;
}

export interface FormationPreset {
  id: string;
  name: string;
  icon: string;
  description: string;
  deployedIds: string[];
}

export const CHARACTERS_STORAGE_KEY = 'picto_duel_characters_v1';
export const FORMATIONS_STORAGE_KEY = 'picto_duel_formations_v1';
export const BASE_CHARACTER_COUNT = 12;
export const MAX_DEPLOYED_COUNT = 5;
export const STAT_POINT_BUDGET = 240;

export const STAT_LIMITS = {
  hp: { min: 40, max: 140, step: 5, label: 'HP' },
  atk: { min: 15, max: 90, step: 5, label: 'ATK' },
  def: { min: 15, max: 90, step: 5, label: 'DEF' },
  spd: { min: 15, max: 90, step: 5, label: 'SPD' },
} as const;

export const ROLE_META: Record<CharacterRole, CharacterRoleMeta> = {
  attacker: {
    id: 'attacker',
    label: 'アタッカー',
    shortLabel: '攻撃',
    badgeEn: 'ATTACKER',
    accent: '#D86344',
    description: '高い攻撃力と機動力で前線を切り開く主力。',
  },
  defender: {
    id: 'defender',
    label: 'ディフェンダー',
    shortLabel: '防御',
    badgeEn: 'DEFENDER',
    accent: '#4F9BB5',
    description: '強固な耐久力で味方を守り抜く盾役。',
  },
  supporter: {
    id: 'supporter',
    label: 'サポーター',
    shortLabel: '支援',
    badgeEn: 'SUPPORTER',
    accent: '#59A674',
    description: '回復と補助で部隊の継戦力を高める要。',
  },
  tactician: {
    id: 'tactician',
    label: 'タクティシャン',
    shortLabel: '戦術',
    badgeEn: 'TACTICIAN',
    accent: '#B589D6',
    description: '状況判断と連携で戦況を操る指揮役。',
  },
};

export const ROLE_LIST: CharacterRoleMeta[] = [
  ROLE_META.attacker,
  ROLE_META.defender,
  ROLE_META.supporter,
  ROLE_META.tactician,
];

export const CHARACTER_COLORS: CharacterColorMeta[] = [
  { id: 'crimson', label: '朱紅', hex: '#D86344', softHex: '#59291E', borderHex: '#EA8D70' },
  { id: 'amber', label: '琥珀', hex: '#D89B3C', softHex: '#4E3818', borderHex: '#F0C069' },
  { id: 'emerald', label: '翡翠', hex: '#4F9E78', softHex: '#1F4133', borderHex: '#7BC9A1' },
  { id: 'azure', label: '蒼藍', hex: '#4C8EB8', softHex: '#1D3A4E', borderHex: '#80BCE0' },
  { id: 'violet', label: '紫苑', hex: '#9A72BE', softHex: '#352645', borderHex: '#C29EE2' },
  { id: 'slate', label: '灰鉄', hex: '#8A96A0', softHex: '#2E363D', borderHex: '#B6C2CC' },
];

export const CHARACTER_COLOR_MAP: Record<CharacterColorId, CharacterColorMeta> =
  Object.fromEntries(CHARACTER_COLORS.map((c) => [c.id, c])) as Record<
    CharacterColorId,
    CharacterColorMeta
  >;

export const CHARACTER_ICON_OPTIONS: { id: string; label: string }[] = [
  { id: 'mon_wolf', label: '狼' },
  { id: 'mon_fox', label: '狐' },
  { id: 'mon_hawk', label: '鷹' },
  { id: 'mon_bear', label: '熊' },
  { id: 'mon_dragon', label: '竜' },
  { id: 'mon_turtle', label: '亀' },
  { id: 'mon_golem', label: '巨像' },
  { id: 'mon_boar', label: '猪' },
  { id: 'mon_deer', label: '鹿' },
  { id: 'mon_owl', label: '梟' },
  { id: 'mon_slime', label: 'スライム' },
  { id: 'mag_arrow', label: '矢' },
  { id: 'mag_bolt', label: '雷' },
  { id: 'mag_wave', label: '波' },
  { id: 'mag_boost', label: '鼓舞' },
  { id: 'mag_heal', label: '癒し' },
  { id: 'mag_draw', label: '導き' },
  { id: 'mag_sprout', label: '芽吹き' },
  { id: 'mana_sun', label: '太陽' },
  { id: 'mana_crystal', label: '結晶' },
];

export const CHARACTER_SKILLS: CharacterSkill[] = [
  { id: 'vanguard_strike', name: '先陣の一撃', role: 'attacker', tag: 'ATK+', description: '開始時、自身のATK+15%' },
  { id: 'swift_fang', name: '疾風の牙', role: 'attacker', tag: 'SPD+', description: '開始時、自身のSPD+15%' },
  { id: 'crimson_surge', name: '紅蓮の連撃', role: 'attacker', tag: '突破', description: '攻撃タイプカード使用時、ダメージ+4' },
  { id: 'iron_bulwark', name: '鉄壁の構え', role: 'defender', tag: 'DEF+', description: '開始時、自身のDEF+20%' },
  { id: 'bastion_guard', name: '守護の誓い', role: 'defender', tag: '守護', description: '開始時、自身に盾+14' },
  { id: 'stone_resolve', name: '磐石の意志', role: 'defender', tag: '耐性', description: 'HP50%以下の時、被ダメージ-22%' },
  { id: 'warm_breeze', name: '慈愛の風', role: 'supporter', tag: '回復', description: 'ターン開始時、味方全員のHP+6' },
  { id: 'battle_hymn', name: '戦場の讃歌', role: 'supporter', tag: '強化', description: '開始時、味方全員のATK+4' },
  { id: 'calm_veil', name: '静謐の帳', role: 'supporter', tag: '補助', description: '開始時、自身に盾+10・味方全員に盾+8' },
  { id: 'keen_order', name: '的確な号令', role: 'tactician', tag: '連携', description: '開始時、初期AP+1（上限6）' },
  { id: 'sight_shift', name: '戦局の先読み', role: 'tactician', tag: '分析', description: '攻撃時、35%の確率でダメージ+6' },
  { id: 'balanced_doctrine', name: '均衡の戦法', role: 'any', tag: '汎用', description: '開始時、最大HP+14・ATK+5・DEF+5' },
];

export const SKILL_MAP: Record<string, CharacterSkill> = Object.fromEntries(
  CHARACTER_SKILLS.map((s) => [s.id, s]),
);

const DEFAULT_CHARACTERS_RAW: CharacterConfig[] = [
  {
    id: 'char_01',
    slotNumber: 1,
    name: 'アカツキ',
    title: '先鋒の紅狼',
    role: 'attacker',
    icon: 'mon_wolf',
    color: 'crimson',
    skillId: 'vanguard_strike',
    skillCardIds: ['sc_slash', 'sc_slash', 'sc_slash', 'sc_thrust', 'sc_thrust', 'sc_flurry', 'sc_crimson_break', 'sc_guard', 'sc_parry'],
    quote: '',
    stats: { hp: 70, atk: 70, def: 45, spd: 55 },
  },
  {
    id: 'char_02',
    slotNumber: 2,
    name: 'クロガネ',
    title: '不屈の鉄盾',
    role: 'defender',
    icon: 'mon_golem',
    color: 'slate',
    skillId: 'iron_bulwark',
    skillCardIds: ['sc_guard', 'sc_guard', 'sc_guard', 'sc_parry', 'sc_parry', 'sc_iron_wall', 'sc_iron_wall', 'sc_aegis', 'sc_slash'],
    quote: '',
    stats: { hp: 100, atk: 35, def: 75, spd: 30 },
  },
  {
    id: 'char_03',
    slotNumber: 3,
    name: 'セレス',
    title: '翠風の癒し手',
    role: 'supporter',
    icon: 'mon_deer',
    color: 'emerald',
    skillId: 'warm_breeze',
    skillCardIds: ['sc_breath', 'sc_breath', 'sc_breath', 'sc_mend', 'sc_mend', 'sc_cheer', 'sc_cheer', 'sc_sanctuary', 'sc_guard'],
    quote: '',
    stats: { hp: 75, atk: 35, def: 55, spd: 75 },
  },
  {
    id: 'char_04',
    slotNumber: 4,
    name: 'ミカゲ',
    title: '蒼眼の参謀',
    role: 'tactician',
    icon: 'mon_owl',
    color: 'azure',
    skillId: 'keen_order',
    skillCardIds: ['sc_feint', 'sc_feint', 'sc_feint', 'sc_focus', 'sc_focus', 'sc_command', 'sc_command', 'sc_checkmate', 'sc_parry'],
    quote: '',
    stats: { hp: 65, atk: 50, def: 50, spd: 75 },
  },
  {
    id: 'char_05',
    slotNumber: 5,
    name: 'ヒバナ',
    title: '烈火の突撃兵',
    role: 'attacker',
    icon: 'mon_boar',
    color: 'amber',
    skillId: 'crimson_surge',
    skillCardIds: ['sc_slash', 'sc_slash', 'sc_thrust', 'sc_thrust', 'sc_flurry', 'sc_flurry', 'sc_crimson_break', 'sc_parry', 'sc_guard'],
    quote: '',
    stats: { hp: 80, atk: 75, def: 40, spd: 45 },
  },
  {
    id: 'char_06',
    slotNumber: 6,
    name: 'アオバ',
    title: '玄甲の守護者',
    role: 'defender',
    icon: 'mon_turtle',
    color: 'azure',
    skillId: 'bastion_guard',
    skillCardIds: ['sc_guard', 'sc_guard', 'sc_parry', 'sc_parry', 'sc_iron_wall', 'sc_iron_wall', 'sc_aegis', 'sc_mend', 'sc_breath'],
    quote: '',
    stats: { hp: 105, atk: 30, def: 80, spd: 25 },
  },
  {
    id: 'char_07',
    slotNumber: 7,
    name: 'ユズハ',
    title: '陽光の導き手',
    role: 'supporter',
    icon: 'mana_sun',
    color: 'amber',
    skillId: 'battle_hymn',
    skillCardIds: ['sc_breath', 'sc_breath', 'sc_mend', 'sc_mend', 'sc_cheer', 'sc_cheer', 'sc_sanctuary', 'sc_command', 'sc_focus'],
    quote: '',
    stats: { hp: 70, atk: 45, def: 55, spd: 70 },
  },
  {
    id: 'char_08',
    slotNumber: 8,
    name: 'レイヴン',
    title: '蒼穹の斥候',
    role: 'attacker',
    icon: 'mon_hawk',
    color: 'violet',
    skillId: 'swift_fang',
    skillCardIds: ['sc_feint', 'sc_feint', 'sc_slash', 'sc_slash', 'sc_flurry', 'sc_flurry', 'sc_thrust', 'sc_focus', 'sc_crimson_break'],
    quote: '',
    stats: { hp: 60, atk: 65, def: 35, spd: 80 },
  },
  {
    id: 'char_09',
    slotNumber: 9,
    name: 'イワオ',
    title: '山岳の剛腕',
    role: 'defender',
    icon: 'mon_bear',
    color: 'emerald',
    skillId: 'stone_resolve',
    skillCardIds: ['sc_guard', 'sc_guard', 'sc_guard', 'sc_parry', 'sc_iron_wall', 'sc_iron_wall', 'sc_aegis', 'sc_breath', 'sc_mend'],
    quote: '',
    stats: { hp: 110, atk: 50, def: 60, spd: 20 },
  },
  {
    id: 'char_10',
    slotNumber: 10,
    name: 'シオン',
    title: '幻惑の策士',
    role: 'tactician',
    icon: 'mon_fox',
    color: 'violet',
    skillId: 'sight_shift',
    skillCardIds: ['sc_feint', 'sc_feint', 'sc_focus', 'sc_focus', 'sc_command', 'sc_command', 'sc_checkmate', 'sc_slash', 'sc_flurry'],
    quote: '',
    stats: { hp: 60, atk: 60, def: 45, spd: 75 },
  },
  {
    id: 'char_11',
    slotNumber: 11,
    name: 'リュウセイ',
    title: '星砕きの竜騎',
    role: 'attacker',
    icon: 'mon_dragon',
    color: 'crimson',
    skillId: 'crimson_surge',
    skillCardIds: ['sc_slash', 'sc_slash', 'sc_thrust', 'sc_thrust', 'sc_flurry', 'sc_crimson_break', 'sc_crimson_break', 'sc_cheer', 'sc_parry'],
    quote: '',
    stats: { hp: 80, atk: 80, def: 40, spd: 40 },
  },
  {
    id: 'char_12',
    slotNumber: 12,
    name: 'マシロ',
    title: '星詠みの調和者',
    role: 'supporter',
    icon: 'mana_crystal',
    color: 'slate',
    skillId: 'calm_veil',
    skillCardIds: ['sc_breath', 'sc_breath', 'sc_guard', 'sc_guard', 'sc_mend', 'sc_mend', 'sc_cheer', 'sc_sanctuary', 'sc_focus'],
    quote: '',
    stats: { hp: 80, atk: 40, def: 65, spd: 55 },
  },
];

export const DEFAULT_FORMATIONS: FormationPreset[] = [
  {
    id: 'form_1',
    name: '編成 #1',
    icon: 'mon_dragon',
    description: '攻守と支援を均等に配置した基本の5人編成。',
    deployedIds: ['char_01', 'char_02', 'char_03', 'char_04', 'char_08'],
  },
  {
    id: 'form_2',
    name: '編成 #2',
    icon: 'mon_wolf',
    description: '攻撃役を中心に据えた速攻重視の5人編成。',
    deployedIds: ['char_01', 'char_05', 'char_08', 'char_10', 'char_11'],
  },
  {
    id: 'form_3',
    name: '編成 #3',
    icon: 'mon_turtle',
    description: '防御役と回復役で耐え抜く長期戦向けの5人編成。',
    deployedIds: ['char_02', 'char_06', 'char_09', 'char_03', 'char_07'],
  },
  {
    id: 'form_4',
    name: '編成 #4',
    icon: 'mon_fox',
    description: '機動力と戦術スキルを活かした柔軟な5人編成。',
    deployedIds: ['char_04', 'char_10', 'char_08', 'char_03', 'char_06'],
  },
  {
    id: 'form_5',
    name: '編成 #5',
    icon: 'mon_golem',
    description: '前衛の耐久力を重視した堅守の5人編成。',
    deployedIds: ['char_02', 'char_05', 'char_06', 'char_09', 'char_03'],
  },
  {
    id: 'form_6',
    name: '編成 #6',
    icon: 'mon_hawk',
    description: '高速行動キャラで先手を取る機動力重視の5人編成。',
    deployedIds: ['char_03', 'char_04', 'char_07', 'char_08', 'char_10'],
  },
  {
    id: 'form_7',
    name: '編成 #7',
    icon: 'mon_bear',
    description: '火力と回復を両立させた持続戦向けの5人編成。',
    deployedIds: ['char_01', 'char_09', 'char_11', 'char_03', 'char_07'],
  },
  {
    id: 'form_8',
    name: '編成 #8',
    icon: 'mon_owl',
    description: '自由カスタマイズ用の予備編成スロット。',
    deployedIds: ['char_04', 'char_06', 'char_07', 'char_10', 'char_11'],
  },
];

export function cloneCharacter(c: CharacterConfig): CharacterConfig {
  return { ...c, stats: { ...c.stats }, skillCardIds: [...c.skillCardIds] };
}

export function getDefaultCharacters(): CharacterConfig[] {
  return DEFAULT_CHARACTERS_RAW.map(cloneCharacter);
}

export function getDefaultCharacterById(id: string): CharacterConfig | null {
  const found = DEFAULT_CHARACTERS_RAW.find((c) => c.id === id);
  return found ? cloneCharacter(found) : null;
}

export function getDefaultFormations(): FormationPreset[] {
  return DEFAULT_FORMATIONS.map((f) => ({ ...f, deployedIds: [...f.deployedIds] }));
}

export function getTotalStatPoints(stats: CharacterStats): number {
  return stats.hp + stats.atk + stats.def + stats.spd;
}

export function clampStat(key: keyof CharacterStats, value: number): number {
  const limit = STAT_LIMITS[key];
  const rounded = Math.round(value / limit.step) * limit.step;
  return Math.max(limit.min, Math.min(limit.max, rounded));
}

export function isCharacterCustomized(char: CharacterConfig): boolean {
  const base = DEFAULT_CHARACTERS_RAW.find((c) => c.id === char.id);
  if (!base) return false;
  return (
    char.name !== base.name ||
    char.title !== base.title ||
    char.role !== base.role ||
    char.icon !== base.icon ||
    char.color !== base.color ||
    char.skillId !== base.skillId ||
    !areSkillCardIdsEqual(char.skillCardIds, base.skillCardIds) ||
    char.stats.hp !== base.stats.hp ||
    char.stats.atk !== base.stats.atk ||
    char.stats.def !== base.stats.def ||
    char.stats.spd !== base.stats.spd
  );
}

const LEGACY_DEFAULT_DECKS: Record<string, string[]> = {
  char_01: ['sc_slash', 'sc_slash', 'sc_thrust', 'sc_flurry', 'sc_crimson_break', 'sc_guard'],
  char_02: ['sc_guard', 'sc_guard', 'sc_parry', 'sc_iron_wall', 'sc_iron_wall', 'sc_aegis'],
  char_03: ['sc_breath', 'sc_breath', 'sc_mend', 'sc_mend', 'sc_cheer', 'sc_sanctuary'],
  char_04: ['sc_feint', 'sc_feint', 'sc_focus', 'sc_command', 'sc_command', 'sc_checkmate'],
  char_05: ['sc_slash', 'sc_thrust', 'sc_thrust', 'sc_flurry', 'sc_crimson_break', 'sc_parry'],
  char_06: ['sc_guard', 'sc_parry', 'sc_parry', 'sc_iron_wall', 'sc_aegis', 'sc_mend'],
  char_07: ['sc_breath', 'sc_mend', 'sc_cheer', 'sc_cheer', 'sc_sanctuary', 'sc_command'],
  char_08: ['sc_feint', 'sc_slash', 'sc_flurry', 'sc_flurry', 'sc_thrust', 'sc_focus'],
  char_09: ['sc_guard', 'sc_guard', 'sc_iron_wall', 'sc_iron_wall', 'sc_aegis', 'sc_breath'],
  char_10: ['sc_feint', 'sc_focus', 'sc_focus', 'sc_command', 'sc_checkmate', 'sc_slash'],
  char_11: ['sc_slash', 'sc_thrust', 'sc_flurry', 'sc_crimson_break', 'sc_crimson_break', 'sc_cheer'],
  char_12: ['sc_breath', 'sc_guard', 'sc_mend', 'sc_cheer', 'sc_sanctuary', 'sc_focus'],
};

export function sanitizeCharacter(raw: unknown, fallback: CharacterConfig): CharacterConfig {
  if (!raw || typeof raw !== 'object') return cloneCharacter(fallback);
  const obj = raw as Partial<CharacterConfig>;
  const validRole =
    obj.role === 'attacker' ||
    obj.role === 'defender' ||
    obj.role === 'supporter' ||
    obj.role === 'tactician'
      ? obj.role
      : fallback.role;
  const validColor =
    obj.color && CHARACTER_COLOR_MAP[obj.color] ? obj.color : fallback.color;
  const validIcon =
    typeof obj.icon === 'string' && CHARACTER_ICON_OPTIONS.some((o) => o.id === obj.icon)
      ? obj.icon
      : fallback.icon;
  const validSkill =
    typeof obj.skillId === 'string' && SKILL_MAP[obj.skillId]
      ? obj.skillId
      : fallback.skillId;
  const rawStats = obj.stats && typeof obj.stats === 'object' ? obj.stats : fallback.stats;
  const stats: CharacterStats = {
    hp: typeof rawStats.hp === 'number' ? clampStat('hp', rawStats.hp) : fallback.stats.hp,
    atk: typeof rawStats.atk === 'number' ? clampStat('atk', rawStats.atk) : fallback.stats.atk,
    def: typeof rawStats.def === 'number' ? clampStat('def', rawStats.def) : fallback.stats.def,
    spd: typeof rawStats.spd === 'number' ? clampStat('spd', rawStats.spd) : fallback.stats.spd,
  };
  const sanitizedCards = sanitizeSkillCardIds(obj.skillCardIds, fallback.skillCardIds);
  const legacyDefault = LEGACY_DEFAULT_DECKS[fallback.id];
  const skillCardIds =
    legacyDefault && areSkillCardIdsEqual(sanitizedCards, legacyDefault)
      ? [...fallback.skillCardIds]
      : sanitizedCards;
  return {
    id: fallback.id,
    slotNumber: fallback.slotNumber,
    name:
      typeof obj.name === 'string' && obj.name.trim().length > 0
        ? obj.name.trim().slice(0, 14)
        : fallback.name,
    title:
      typeof obj.title === 'string' && obj.title.trim().length > 0
        ? obj.title.trim().slice(0, 18)
        : fallback.title,
    role: validRole,
    icon: validIcon,
    color: validColor,
    skillId: validSkill,
    skillCardIds,
    quote: '',
    stats,
  };
}

export function loadCharacters(): CharacterConfig[] {
  const defaults = getDefaultCharacters();
  try {
    const raw = localStorage.getItem(CHARACTERS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaults;
    const map = new Map<string, unknown>();
    for (const item of parsed) {
      if (item && typeof item === 'object' && 'id' in item) {
        map.set(String((item as { id: unknown }).id), item);
      }
    }
    return defaults.map((def) => sanitizeCharacter(map.get(def.id), def));
  } catch {
    return defaults;
  }
}

export function saveCharacters(characters: CharacterConfig[]): void {
  try {
    localStorage.setItem(CHARACTERS_STORAGE_KEY, JSON.stringify(characters));
  } catch {
    // ignore storage errors
  }
}

export function loadFormations(): FormationPreset[] {
  const defaults = getDefaultFormations();
  const validIds = new Set(DEFAULT_CHARACTERS_RAW.map((c) => c.id));
  try {
    const raw = localStorage.getItem(FORMATIONS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    const loaded = parsed
      .slice(0, 8)
      .map((item, idx) => {
        const obj = (item ?? {}) as Partial<FormationPreset>;
        const fb = defaults[idx] ?? defaults[0];
        const deployed = Array.isArray(obj.deployedIds)
          ? Array.from(
              new Set(
                obj.deployedIds
                  .filter((id): id is string => typeof id === 'string' && validIds.has(id)),
              ),
            ).slice(0, MAX_DEPLOYED_COUNT)
          : fb.deployedIds;
        return {
          id: typeof obj.id === 'string' && obj.id ? obj.id : `form_${idx + 1}`,
          name:
            typeof obj.name === 'string' && obj.name.trim().length > 0
              ? obj.name.trim().slice(0, 16)
              : fb.name,
          icon:
            typeof obj.icon === 'string' && CHARACTER_ICON_OPTIONS.some((o) => o.id === obj.icon)
              ? obj.icon
              : fb.icon,
          description:
            typeof obj.description === 'string'
              ? obj.description.slice(0, 48)
              : fb.description,
          deployedIds: deployed,
        };
      });
    // Ensure all 8 slots exist so the left rail always matches the 8-slot reference layout
    if (loaded.length < defaults.length) {
      const existingIds = new Set(loaded.map((f) => f.id));
      for (const def of defaults) {
        if (loaded.length >= 8) break;
        if (!existingIds.has(def.id)) {
          loaded.push(def);
        }
      }
    }
    return loaded;
  } catch {
    return defaults;
  }
}

export function saveFormations(formations: FormationPreset[]): void {
  try {
    localStorage.setItem(FORMATIONS_STORAGE_KEY, JSON.stringify(formations));
  } catch {
    // ignore storage errors
  }
}

export interface FormationSummary {
  total: number;
  deployedCount: number;
  byRole: Record<CharacterRole, number>;
  avgStats: CharacterStats;
  totalPower: number;
}

export function computeFormationSummary(
  characters: CharacterConfig[],
  deployedIds?: string[],
): FormationSummary {
  const target =
    deployedIds && deployedIds.length > 0
      ? characters.filter((c) => deployedIds.includes(c.id))
      : characters;
  const byRole: Record<CharacterRole, number> = {
    attacker: 0,
    defender: 0,
    supporter: 0,
    tactician: 0,
  };
  let hp = 0;
  let atk = 0;
  let def = 0;
  let spd = 0;
  for (const c of target) {
    byRole[c.role] += 1;
    hp += c.stats.hp;
    atk += c.stats.atk;
    def += c.stats.def;
    spd += c.stats.spd;
  }
  const n = Math.max(1, target.length);
  return {
    total: characters.length,
    deployedCount: deployedIds ? deployedIds.filter((id) => characters.some((c) => c.id === id)).length : characters.length,
    byRole,
    avgStats: {
      hp: Math.round(hp / n),
      atk: Math.round(atk / n),
      def: Math.round(def / n),
      spd: Math.round(spd / n),
    },
    totalPower: hp + atk + def + spd,
  };
}
