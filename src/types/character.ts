export type StatPool = {
  pool: number;
  edge: number;
  current: number;
};

export type Cypher = {
  name: string;
  level: string;
  effect: string;
};

export type Artifact = {
  name: string;
  level: string;
  effect: string;
};

export type Ability = {
  name: string;
  description: string;
  cost?: number;
  pool?: "might" | "speed" | "intellect";
  action?: string;
};

export type EquipmentItem = {
  name: string;
  description?: string;
};

export type Attack = {
  name: string;
  damage: number;
  modifier: number;
  range: string;
  notes?: string;
};

export type SpecialAbility = {
  name: string;
  description: string;
  source: string;
};

export type RecoveryRolls = {
  action: boolean; // false = available, true = used
  tenMinutes: boolean;
  oneHour: boolean;
  tenHours: boolean;
  modifier: number; // Recovery roll bonus: 1d6 + modifier
};

export type DamageTrack = {
  impairment: "healthy" | "impaired" | "debilitated";
};

export interface Character {
  name: string;
  tier: number;
  type: string;
  descriptor: string;
  focus: string;
  portrait?: string; // Base64 encoded image data
  currentXp: number;
  totalXp: number;
  shins: number;
  armor: number;
  effort: number;
  maxCyphers: number;
  stats: {
    might: StatPool;
    speed: StatPool;
    intellect: StatPool;
  };
  cyphers: Cypher[];
  artifacts: Artifact[];
  oddities: string[];
  abilities: Ability[];
  equipment: EquipmentItem[];
  attacks: Attack[];
  specialAbilities: SpecialAbility[];
  recoveryRolls: RecoveryRolls;
  damageTrack: DamageTrack;
  textFields: {
    background: string;
    notes: string;
  };
}

/** Applies a change the user made; `change` returns a new character. */
export type EditCharacter = (change: (character: Character) => Character) => void;
