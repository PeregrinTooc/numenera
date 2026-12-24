import type { Character, StatPool } from "@/types/character";
import { CHARACTER_DEFAULTS } from "@/data/characterDefaults";
import { flag, number, oneOf, section, text, type Repair } from "@/utils/sanitizePrimitives";

const { stats, recoveryRolls, damageTrack, textFields } = CHARACTER_DEFAULTS;

const statPool = (defaults: StatPool): Repair<StatPool> =>
  section<StatPool>(
    {
      pool: number(defaults.pool, 0),
      edge: number(defaults.edge, 0),
      current: number(defaults.current, 0),
    },
    defaults
  );

export const repairStats = section<Character["stats"]>(
  {
    might: statPool(stats.might),
    speed: statPool(stats.speed),
    intellect: statPool(stats.intellect),
  },
  stats
);

export const repairRecoveryRolls = section<Character["recoveryRolls"]>(
  {
    action: flag(recoveryRolls.action),
    tenMinutes: flag(recoveryRolls.tenMinutes),
    oneHour: flag(recoveryRolls.oneHour),
    tenHours: flag(recoveryRolls.tenHours),
    modifier: number(recoveryRolls.modifier),
  },
  recoveryRolls
);

export const repairDamageTrack = section<Character["damageTrack"]>(
  { impairment: oneOf(["healthy", "impaired", "debilitated"], damageTrack.impairment) },
  damageTrack
);

export const repairTextFields = section<Character["textFields"]>(
  { background: text(textFields.background), notes: text(textFields.notes) },
  textFields
);
