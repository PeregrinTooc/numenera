import { Character } from "@/types/character";
import { t } from "@/i18n/index";
import { CHARACTER_DEFAULTS } from "@/data/characterDefaults";
import {
  isText,
  sanitizeArrayField,
  sanitizeItems,
  sanitizeNumber,
  sanitizeString,
  sanitizeXpField,
} from "@/utils/sanitizePrimitives";
import {
  ABILITY_REPAIRS,
  ARTIFACT_REPAIRS,
  ATTACK_REPAIRS,
  CYPHER_REPAIRS,
  EQUIPMENT_REPAIRS,
  SPECIAL_ABILITY_REPAIRS,
  optionalText,
  sanitizeDamageTrack,
  sanitizeRecoveryRolls,
  sanitizeStats,
  sanitizeTextFields,
} from "@/utils/sanitizeSections";

export interface SanitizeResult {
  character: Character;
  warnings: string[];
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

  const input = data as Record<string, unknown>;

  const character: Character = {
    name: sanitizeString(input.name, "name", CHARACTER_DEFAULTS.name, warnings),
    type: sanitizeString(input.type, "type", CHARACTER_DEFAULTS.type, warnings),
    descriptor: sanitizeString(
      input.descriptor,
      "descriptor",
      CHARACTER_DEFAULTS.descriptor,
      warnings
    ),
    focus: sanitizeString(input.focus, "focus", CHARACTER_DEFAULTS.focus, warnings),
    tier: sanitizeNumber(input.tier, "tier", CHARACTER_DEFAULTS.tier, warnings, 1, 6),
    currentXp: sanitizeXpField(input, "currentXp", warnings),
    totalXp: sanitizeXpField(input, "totalXp", warnings),
    shins: sanitizeNumber(input.shins, "shins", CHARACTER_DEFAULTS.shins, warnings, 0),
    armor: sanitizeNumber(input.armor, "armor", CHARACTER_DEFAULTS.armor, warnings, 0),
    effort: sanitizeNumber(input.effort, "effort", CHARACTER_DEFAULTS.effort, warnings, 1, 6),
    maxCyphers: sanitizeNumber(
      input.maxCyphers,
      "maxCyphers",
      CHARACTER_DEFAULTS.maxCyphers,
      warnings,
      0
    ),
    stats: sanitizeStats(input.stats, warnings),
    recoveryRolls: sanitizeRecoveryRolls(input.recoveryRolls, warnings),
    damageTrack: sanitizeDamageTrack(input.damageTrack, warnings),
    textFields: sanitizeTextFields(input.textFields, warnings),
    cyphers: sanitizeItems(input, "cyphers", warnings, CYPHER_REPAIRS),
    artifacts: sanitizeItems(input, "artifacts", warnings, ARTIFACT_REPAIRS),
    oddities: sanitizeArrayField(input, "oddities", warnings, isText, (oddity) => oddity),
    abilities: sanitizeItems(input, "abilities", warnings, ABILITY_REPAIRS),
    equipment: sanitizeItems(input, "equipment", warnings, EQUIPMENT_REPAIRS),
    attacks: sanitizeItems(input, "attacks", warnings, ATTACK_REPAIRS),
    specialAbilities: sanitizeItems(input, "specialAbilities", warnings, SPECIAL_ABILITY_REPAIRS),
  };

  const portrait = optionalText(input.portrait, "portrait", warnings);
  if (portrait !== undefined) character.portrait = portrait;

  return { character, warnings };
}
