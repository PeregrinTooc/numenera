import {
  CARD_CONFIGS,
  CARD_TYPE_TO_PROPERTY,
  EMPTY_ARRAYS,
  FULL_CHARACTER,
  sampleCard,
} from "./cardTestFixtures.js";
import type { StatRow } from "./character.js";
import type { SetupDsl } from "./setup.js";
import { intCell } from "./tableRows.js";

const NUMERIC_PROPERTIES = ["damage", "modifier", "cost"];

function cardWith(name: string, properties: Record<string, string>): Record<string, unknown> {
  const card: Record<string, unknown> = { name };
  for (const [property, value] of Object.entries(properties)) {
    card[property] = NUMERIC_PROPERTIES.includes(property) ? intCell(value, property) : value;
  }
  return card;
}

const RESOURCE_PROPERTIES: Record<string, string> = {
  "Current XP": "currentXp",
  "Total XP": "totalXp",
  Shins: "shins",
  Armor: "armor",
  "Max Cyphers": "maxCyphers",
  Effort: "effort",
};

/** The character a scenario starts with, as far as the scenario says something about it. */
export class StartingCharacterDsl {
  constructor(private setup: SetupDsl) {}

  async hasStat(stat: string, field: string, value: number): Promise<void> {
    const current = FULL_CHARACTER.stats[stat.toLowerCase() as keyof typeof FULL_CHARACTER.stats];
    await this.setup.newCharacter({
      stats: {
        ...FULL_CHARACTER.stats,
        [stat.toLowerCase()]: { ...current, [field.toLowerCase()]: value },
      },
    });
  }

  async hasBasicInfo(field: string, value: string | number): Promise<void> {
    await this.setup.newCharacter({ [field]: value });
  }

  async hasBasicInformation(fields: Record<string, string>): Promise<void> {
    const { tier, ...rest } = fields;
    await this.setup.newCharacter({
      ...rest,
      ...(tier === undefined ? {} : { tier: intCell(tier, "Tier") }),
    });
  }

  async hasStats(rows: StatRow[]): Promise<void> {
    const stats = { ...FULL_CHARACTER.stats } as Record<string, unknown>;
    for (const { stat, pool, edge, current } of rows) {
      stats[stat.toLowerCase()] = {
        pool: intCell(pool, `${stat} pool`),
        edge: intCell(edge, `${stat} edge`),
        current: intCell(current, `${stat} current`),
      };
    }
    await this.setup.newCharacter({ stats });
  }

  async hasText(field: string, text: string): Promise<void> {
    await this.setup.newCharacter({ textFields: { ...FULL_CHARACTER.textFields, [field]: text } });
  }

  async hasResource(resource: string, value: number): Promise<void> {
    await this.setup.newCharacter({ [RESOURCE_PROPERTIES[resource]]: value });
  }

  async hasXp(current: number, total: number): Promise<void> {
    await this.setup.newCharacter({ currentXp: current, totalXp: total });
  }

  async hasLegacyXp(xp: number): Promise<void> {
    const {
      currentXp: _currentXp,
      totalXp: _totalXp,
      ...rest
    } = { ...FULL_CHARACTER, ...EMPTY_ARRAYS };
    await this.setup.replaceCharacter({ ...rest, xp });
  }

  async has(kind: string, names: string[]): Promise<void> {
    await this.setup.newCharacter({
      [CARD_TYPE_TO_PROPERTY[kind]]: names.map((name) => sampleCard(kind, name)),
    });
  }

  private async hasEntry(
    kind: string,
    name: string,
    properties: Record<string, string>
  ): Promise<void> {
    await this.setup.newCharacter({ [CARD_TYPE_TO_PROPERTY[kind]]: [cardWith(name, properties)] });
  }

  async hasEntryWithUnbrokenName(kind: string, length: number): Promise<void> {
    await this.hasEntry(kind, "W".repeat(length), { damage: "4", modifier: "1", range: "Short" });
  }

  async hasNameWithoutSpaces(length: number): Promise<void> {
    await this.hasBasicInfo("name", "W".repeat(length));
  }

  async hasCount(kind: string, count: number): Promise<void> {
    const samples = CARD_CONFIGS[kind].sampleCards;
    if (count > samples.length) {
      throw new Error(
        `Only ${samples.length} sample ${kind} entries available, asked for ${count}`
      );
    }
    await this.setup.newCharacter({ [CARD_TYPE_TO_PROPERTY[kind]]: samples.slice(0, count) });
  }

  async hasEveryKindOfEntry(): Promise<void> {
    await this.setup.newCharacter(
      Object.fromEntries(
        Object.keys(EMPTY_ARRAYS).map((collection) => [
          collection,
          FULL_CHARACTER[collection as keyof typeof EMPTY_ARRAYS],
        ])
      )
    );
  }
}
