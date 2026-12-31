import {
  Ability,
  Artifact,
  Attack,
  Character,
  Cypher,
  EquipmentItem,
  SpecialAbility,
} from "@/types/character";
import { t } from "@/i18n/index";
import { CHARACTER_DEFAULTS } from "@/data/characterDefaults";
import {
  sanitizeNumber,
  sanitizeString,
  type Repair,
  type RepairsOf,
} from "@/utils/sanitizePrimitives";
import { STAT_NAMES } from "@/utils/characterFieldGroups";

export function sanitizeStats(data: unknown, warnings: string[]): Character["stats"] {
  const defaults = CHARACTER_DEFAULTS.stats;

  if (data === undefined || data === null || typeof data !== "object") {
    if (data !== undefined) {
      warnings.push(t("validation.sanitize.wrongType", { field: "stats", expected: "object" }));
    } else {
      warnings.push(t("validation.sanitize.missingField", { field: "stats" }));
    }
    return globalThis.structuredClone(defaults);
  }

  const input = data as Record<string, unknown>;

  return {
    might: sanitizeStatPool(input.might, "stats.might", defaults.might, warnings),
    speed: sanitizeStatPool(input.speed, "stats.speed", defaults.speed, warnings),
    intellect: sanitizeStatPool(input.intellect, "stats.intellect", defaults.intellect, warnings),
  };
}

function sanitizeStatPool(
  data: unknown,
  path: string,
  defaults: { pool: number; edge: number; current: number },
  warnings: string[]
): { pool: number; edge: number; current: number } {
  if (data === undefined || data === null || typeof data !== "object") {
    if (data !== undefined) {
      warnings.push(t("validation.sanitize.wrongType", { field: path, expected: "object" }));
    } else {
      warnings.push(t("validation.sanitize.missingField", { field: path }));
    }
    return { ...defaults };
  }

  const input = data as Record<string, unknown>;

  const sanitizePoolNum = (field: string, def: number): number =>
    sanitizeNumber(input[field], `${path}.${field}`, def, warnings, 0);

  return {
    pool: sanitizePoolNum("pool", defaults.pool),
    edge: sanitizePoolNum("edge", defaults.edge),
    current: sanitizePoolNum("current", defaults.current),
  };
}

export function sanitizeRecoveryRolls(
  data: unknown,
  warnings: string[]
): Character["recoveryRolls"] {
  const defaults = CHARACTER_DEFAULTS.recoveryRolls;

  if (data === undefined || data === null || typeof data !== "object") {
    if (data !== undefined) {
      warnings.push(
        t("validation.sanitize.wrongType", { field: "recoveryRolls", expected: "object" })
      );
    } else {
      warnings.push(t("validation.sanitize.missingField", { field: "recoveryRolls" }));
    }
    return { ...defaults };
  }

  const input = data as Record<string, unknown>;

  const sanitizeBool = (field: string, def: boolean): boolean => {
    const fullPath = `recoveryRolls.${field}`;
    if (input[field] === undefined) {
      warnings.push(t("validation.sanitize.missingField", { field: fullPath }));
      return def;
    }
    if (typeof input[field] !== "boolean") {
      warnings.push(t("validation.sanitize.wrongType", { field: fullPath, expected: "boolean" }));
      return def;
    }
    return input[field] as boolean;
  };

  return {
    action: sanitizeBool("action", defaults.action),
    tenMinutes: sanitizeBool("tenMinutes", defaults.tenMinutes),
    oneHour: sanitizeBool("oneHour", defaults.oneHour),
    tenHours: sanitizeBool("tenHours", defaults.tenHours),
    modifier: sanitizeNumber(input.modifier, "recoveryRolls.modifier", defaults.modifier, warnings),
  };
}

export function sanitizeDamageTrack(data: unknown, warnings: string[]): Character["damageTrack"] {
  const defaults = CHARACTER_DEFAULTS.damageTrack;

  if (data === undefined || data === null || typeof data !== "object") {
    if (data !== undefined) {
      warnings.push(
        t("validation.sanitize.wrongType", { field: "damageTrack", expected: "object" })
      );
    } else {
      warnings.push(t("validation.sanitize.missingField", { field: "damageTrack" }));
    }
    return { ...defaults };
  }

  const input = data as Record<string, unknown>;

  if (typeof input.impairment !== "string") {
    warnings.push(
      t("validation.sanitize.wrongType", { field: "damageTrack.impairment", expected: "string" })
    );
    return { impairment: defaults.impairment };
  }

  const validImpairments = ["healthy", "impaired", "debilitated"];
  if (!validImpairments.includes(input.impairment)) {
    warnings.push(t("validation.sanitize.invalidValue", { field: "damageTrack.impairment" }));
    return { impairment: defaults.impairment };
  }

  return { impairment: input.impairment as "healthy" | "impaired" | "debilitated" };
}

export function sanitizeTextFields(data: unknown, warnings: string[]): Character["textFields"] {
  const defaults = CHARACTER_DEFAULTS.textFields;

  if (data === undefined || data === null || typeof data !== "object") {
    if (data !== undefined) {
      warnings.push(
        t("validation.sanitize.wrongType", { field: "textFields", expected: "object" })
      );
    } else {
      warnings.push(t("validation.sanitize.missingField", { field: "textFields" }));
    }
    return { ...defaults };
  }

  const input = data as Record<string, unknown>;

  return {
    background: sanitizeString(
      input.background,
      "textFields.background",
      defaults.background,
      warnings
    ),
    notes: sanitizeString(input.notes, "textFields.notes", defaults.notes, warnings),
  };
}

const text: Repair<string> = (value, field, warnings) => sanitizeString(value, field, "", warnings);

/** A level written as a number works everywhere a text does, so it is not treated as damaged. */
const level: Repair<string> = (value, field, warnings) =>
  Number.isFinite(value) ? (value as string) : text(value, field, warnings);

export const optionalText: Repair<string | undefined> = (value, field, warnings) =>
  value === undefined ? undefined : sanitizeString(value, field, undefined, warnings);

const number: Repair<number> = (value, field, warnings) =>
  sanitizeNumber(value, field, 0, warnings);

const optionalNumber: Repair<number | undefined> = (value, field, warnings) =>
  value === undefined ? undefined : sanitizeNumber(value, field, undefined, warnings);

const optionalPool: Repair<Ability["pool"]> = (value, field, warnings) => {
  const pool = STAT_NAMES.find((stat) => stat === value);
  if (pool === undefined && value !== undefined) {
    warnings.push(t("validation.sanitize.invalidValue", { field }));
  }
  return pool;
};

export const CYPHER_REPAIRS: RepairsOf<Cypher> = { name: text, level, effect: text };

export const ARTIFACT_REPAIRS: RepairsOf<Artifact> = { name: text, level, effect: text };

export const ABILITY_REPAIRS: RepairsOf<Ability> = {
  name: text,
  description: text,
  cost: optionalNumber,
  pool: optionalPool,
  action: optionalText,
};

export const EQUIPMENT_REPAIRS: RepairsOf<EquipmentItem> = {
  name: text,
  description: optionalText,
};

export const ATTACK_REPAIRS: RepairsOf<Attack> = {
  name: text,
  damage: number,
  modifier: number,
  range: text,
  notes: optionalText,
};

export const SPECIAL_ABILITY_REPAIRS: RepairsOf<SpecialAbility> = {
  name: text,
  description: text,
  source: text,
};
