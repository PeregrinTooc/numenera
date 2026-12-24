import type {
  Ability,
  Artifact,
  Attack,
  Cypher,
  EquipmentItem,
  SpecialAbility,
} from "@/types/character";
import {
  listOf,
  number,
  oneOf,
  optional,
  optionalNumber,
  optionalText,
  repairFields,
  text,
  writtenAsText,
  type Repair,
  type RepairsOf,
} from "@/utils/sanitizePrimitives";
import { isRecord } from "@/utils/typeGuards";

const itemText = writtenAsText(text(""));
const optionalItemText = writtenAsText(optionalText);

/** Fields the app does not know stay: removing them would count as a change of the character. */
const itemsWith = <T extends object>(repairs: RepairsOf<T>): Repair<T[]> =>
  listOf(isRecord, (item, field, warnings) => {
    const unknownFields = Object.entries(item).filter(([name]) => !(name in repairs));
    return {
      ...Object.fromEntries(unknownFields),
      ...repairFields(repairs, item, `${field}.`, warnings),
    };
  });

export const repairCyphers = itemsWith<Cypher>({
  name: itemText,
  level: itemText,
  effect: itemText,
});

export const repairArtifacts = itemsWith<Artifact>({
  name: itemText,
  level: itemText,
  effect: itemText,
});

export const repairAbilities = itemsWith<Ability>({
  name: itemText,
  description: itemText,
  cost: optionalNumber,
  pool: optional(oneOf(["might", "speed", "intellect"], undefined)),
  action: optionalItemText,
});

export const repairEquipment = itemsWith<EquipmentItem>({
  name: itemText,
  description: optionalItemText,
});

export const repairAttacks = itemsWith<Attack>({
  name: itemText,
  damage: number(0),
  modifier: number(0),
  range: itemText,
  notes: optionalItemText,
});

export const repairSpecialAbilities = itemsWith<SpecialAbility>({
  name: itemText,
  description: itemText,
  source: itemText,
});
