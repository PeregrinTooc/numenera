import { t } from "@/i18n/index";
import { CHARACTER_DEFAULTS } from "@/data/characterDefaults";
import { isRecord } from "@/utils/typeGuards";

export const isText = (value: unknown): value is string => typeof value === "string";

export function sanitizeString<Default>(
  value: unknown,
  field: string,
  defaultValue: Default,
  warnings: string[]
): string | Default {
  if (value === undefined) {
    warnings.push(t("validation.sanitize.missingField", { field }));
    return defaultValue;
  }
  if (!isText(value)) {
    warnings.push(t("validation.sanitize.wrongType", { field, expected: "string" }));
    return defaultValue;
  }
  return value;
}

export function sanitizeNumber<Default>(
  value: unknown,
  field: string,
  defaultValue: Default,
  warnings: string[],
  min = -Infinity,
  max = Infinity
): number | Default {
  if (value === undefined) {
    warnings.push(t("validation.sanitize.missingField", { field }));
    return defaultValue;
  }
  // A file can hold Infinity (as 1e999), but an export would turn it into null
  if (typeof value !== "number" || !Number.isFinite(value)) {
    warnings.push(t("validation.sanitize.wrongType", { field, expected: "number" }));
    return defaultValue;
  }
  return Math.min(max, Math.max(min, value));
}

/**
 * Sanitizes an XP field (currentXp or totalXp), falling back to a legacy
 * single `xp` value when the new field is absent — lets old saves/exports
 * with only `xp` populate both new fields with that value.
 */
export function sanitizeXpField(
  input: Record<string, unknown>,
  field: "currentXp" | "totalXp",
  warnings: string[]
): number {
  if (input[field] !== undefined) {
    return sanitizeNumber(input[field], field, CHARACTER_DEFAULTS[field], warnings, 0);
  }
  if (input.xp !== undefined) {
    return sanitizeNumber(input.xp, "xp", CHARACTER_DEFAULTS[field], warnings, 0);
  }
  warnings.push(t("validation.sanitize.missingField", { field }));
  return CHARACTER_DEFAULTS[field];
}

/** Turns the untrusted `value` of `field` into a usable one, and warns when it was not. */
export type Repair<T> = (value: unknown, field: string, warnings: string[]) => T;

/** A repair for every field of T, the optional ones included: a forgotten one does not compile. */
export type RepairsOf<T> = { [Field in keyof T]-?: Repair<T[Field]> };

/** A list without the entries that are not of the kind of `isItem`, and with the others repaired. */
export function sanitizeArrayField<V, T>(
  input: Record<string, unknown>,
  field: string,
  warnings: string[],
  isItem: (item: unknown) => item is V,
  repairItem: (item: V, field: string, warnings: string[]) => T
): T[] {
  const list = input[field];
  if (list === undefined) {
    warnings.push(t("validation.sanitize.missingField", { field }));
    return [];
  }
  if (!Array.isArray(list)) {
    warnings.push(t("validation.sanitize.wrongType", { field, expected: "array" }));
    return [];
  }

  return list.flatMap((item: unknown, index) => {
    if (isItem(item)) return [repairItem(item, `${field}[${index}]`, warnings)];
    warnings.push(t("validation.sanitize.invalidArrayItem", { field, index }));
    return [];
  });
}

export function sanitizeItems<T extends object>(
  input: Record<string, unknown>,
  field: string,
  warnings: string[],
  repairs: RepairsOf<T>
): T[] {
  return sanitizeArrayField(input, field, warnings, isRecord, (item, path) =>
    repairFields(item, path, warnings, repairs)
  );
}

/** Starts from the item as it is: a changed order or a lost unknown field would count as an edit. */
function repairFields<T extends object>(
  item: Record<string, unknown>,
  path: string,
  warnings: string[],
  repairs: RepairsOf<T>
): T {
  const repaired = { ...item };
  for (const field of Object.keys(repairs) as (keyof T & string)[]) {
    const value = repairs[field](item[field], `${path}.${field}`, warnings);
    if (value === undefined) delete repaired[field];
    else repaired[field] = value;
  }
  // RepairsOf<T> ensures a repaired value for each field of T
  return repaired as T;
}
