import { Character } from "@/types/character";
import { t } from "@/i18n/index";
import { CHARACTER_DEFAULTS } from "@/data/characterDefaults";
import {
  repairAbilities,
  repairArtifacts,
  repairAttacks,
  repairCyphers,
  repairEquipment,
  repairSpecialAbilities,
} from "@/utils/sanitizeItems";
import {
  listOfTexts,
  number,
  optionalText,
  repairFields,
  text,
  type RepairsOf,
} from "@/utils/sanitizePrimitives";
import {
  repairDamageTrack,
  repairRecoveryRolls,
  repairStats,
  repairTextFields,
} from "@/utils/sanitizeSections";

export interface SanitizeResult {
  character: Character;
  warnings: string[];
}

const REPAIRS: RepairsOf<Character> = {
  name: text(CHARACTER_DEFAULTS.name),
  type: text(CHARACTER_DEFAULTS.type),
  descriptor: text(CHARACTER_DEFAULTS.descriptor),
  focus: text(CHARACTER_DEFAULTS.focus),
  tier: number(CHARACTER_DEFAULTS.tier, 1, 6),
  currentXp: number(CHARACTER_DEFAULTS.currentXp, 0),
  totalXp: number(CHARACTER_DEFAULTS.totalXp, 0),
  shins: number(CHARACTER_DEFAULTS.shins, 0),
  armor: number(CHARACTER_DEFAULTS.armor, 0),
  effort: number(CHARACTER_DEFAULTS.effort, 1, 6),
  maxCyphers: number(CHARACTER_DEFAULTS.maxCyphers, 0),
  stats: repairStats,
  recoveryRolls: repairRecoveryRolls,
  damageTrack: repairDamageTrack,
  textFields: repairTextFields,
  cyphers: repairCyphers,
  artifacts: repairArtifacts,
  oddities: listOfTexts,
  abilities: repairAbilities,
  equipment: repairEquipment,
  attacks: repairAttacks,
  specialAbilities: repairSpecialAbilities,
  portrait: optionalText,
};

/** Saves and files from before `xp` was split into two fields have only that one. */
function withXpSplit({ xp, ...input }: Record<string, unknown>): Record<string, unknown> {
  return { currentXp: xp, totalXp: xp, ...input };
}

export function sanitizeCharacter(data: unknown): SanitizeResult {
  const warnings: string[] = [];

  if (data === null || data === undefined) {
    warnings.push(t("validation.sanitize.nullInput"));
    return { character: globalThis.structuredClone(CHARACTER_DEFAULTS), warnings };
  }

  if (typeof data !== "object") {
    warnings.push(t("validation.sanitize.invalidType"));
    return { character: globalThis.structuredClone(CHARACTER_DEFAULTS), warnings };
  }

  const input = withXpSplit(data as Record<string, unknown>);
  return { character: repairFields(REPAIRS, input, "", warnings), warnings };
}
