import { t } from "@/i18n/index";
import { isRecord } from "@/utils/typeGuards";

/**
 * Turns the untrusted `value` of `field` into one the app can work with, and says in
 * `warnings` what had to be given up for it.
 */
export type Repair<T> = (value: unknown, field: string, warnings: string[]) => T;

/** The repair of every field of T, the optional ones included, so that none can be forgotten. */
export type RepairsOf<T> = { [Field in keyof T]-?: Repair<T[Field]> };

function repairUnless<T, D>(
  isUsable: (value: unknown) => value is T,
  expected: string,
  defaultValue: D
): Repair<T | D> {
  return (value, field, warnings) => {
    if (isUsable(value)) return value;
    warnings.push(
      value === undefined
        ? t("validation.sanitize.missingField", { field })
        : t("validation.sanitize.wrongType", { field, expected })
    );
    return defaultValue;
  };
}

const isText = (value: unknown): value is string => typeof value === "string";
const isFlag = (value: unknown): value is boolean => typeof value === "boolean";
/** JSON has no NaN and no Infinity: they would come back from an exported file as null. */
const isNumber = (value: unknown): value is number => Number.isFinite(value);

export const text = (defaultValue: string): Repair<string> =>
  repairUnless(isText, "string", defaultValue);

export const flag = (defaultValue: boolean): Repair<boolean> =>
  repairUnless(isFlag, "boolean", defaultValue);

export function number(defaultValue: number, min = -Infinity, max = Infinity): Repair<number> {
  const repair = repairUnless(isNumber, "number", defaultValue);
  return (...args) => Math.min(max, Math.max(min, repair(...args)));
}

export function oneOf<T extends string, D>(allowed: readonly T[], defaultValue: D): Repair<T | D> {
  const repairText = repairUnless(isText, "string", null);
  return (value, field, warnings) => {
    const found = repairText(value, field, warnings);
    if (found === null) return defaultValue;

    const match = allowed.find((one) => one === found);
    if (match === undefined) warnings.push(t("validation.sanitize.invalidValue", { field }));
    return match ?? defaultValue;
  };
}

/** A field that may be missing. One that cannot be used is left out. */
export function optional<T>(repair: Repair<T>): Repair<T | undefined> {
  return (value, ...rest) => (value === undefined ? undefined : repair(value, ...rest));
}

export const optionalText = optional(repairUnless(isText, "string", undefined));
export const optionalNumber = optional(repairUnless(isNumber, "number", undefined));

/** A level like 3 is written as a number easily, and means the same as "3". */
export function writtenAsText<T>(repair: Repair<T>): Repair<T> {
  return (value, ...rest) => repair(isNumber(value) ? String(value) : value, ...rest);
}

export function section<T extends object>(repairs: RepairsOf<T>, defaultValue: T): Repair<T> {
  const repairObject = repairUnless(isRecord, "object", null);
  return (value, field, warnings) => {
    const found = repairObject(value, field, warnings);
    return found
      ? repairFields(repairs, found, `${field}.`, warnings)
      : globalThis.structuredClone(defaultValue);
  };
}

/** A list without the entries that are not of the kind of `isItem`, and with the others repaired. */
export function listOf<V, T>(
  isItem: (value: unknown) => value is V,
  repairItem: (item: V, field: string, warnings: string[]) => T
): Repair<T[]> {
  const repairList = repairUnless(Array.isArray, "array", []);
  return (value, field, warnings) =>
    repairList(value, field, warnings).flatMap((item: unknown, index: number) => {
      if (isItem(item)) return [repairItem(item, `${field}[${index}]`, warnings)];
      warnings.push(t("validation.sanitize.invalidArrayItem", { field, index }));
      return [];
    });
}

export const listOfTexts = listOf(isText, (item) => item);

/** `source` with every field repaired; `path` goes before their names in the warnings. */
export function repairFields<T extends object>(
  repairs: RepairsOf<T>,
  source: Record<string, unknown>,
  path: string,
  warnings: string[]
): T {
  const fields = Object.keys(repairs) as (keyof T & string)[];
  const repaired = fields
    .map((field) => [field, repairs[field](source[field], `${path}${field}`, warnings)] as const)
    .filter(([, value]) => value !== undefined);
  // What RepairsOf<T> ensures: there is a value for each field but the optional ones
  return Object.fromEntries(repaired) as T;
}
