import { t } from "@/i18n/index";
import type { Character } from "@/types/character";

/** The sentence on top of the sheet, shortened to what is filled in. */
export function summarizeCharacter({
  tier,
  descriptor,
  type,
  focus,
}: Pick<Character, "tier" | "descriptor" | "type" | "focus">): string {
  const whatItIs = [descriptor.trim(), type.trim()].filter(Boolean);
  const intro = [t("character.tier"), tier, ...whatItIs].join(" ");
  if (!focus.trim()) return intro;

  const connector = whatItIs.length > 0 ? t("character.sentence.connector") : "·";
  return `${intro} ${connector} ${focus.trim()}`;
}

export function shownName(name: string): string {
  return name.trim() || t("characters.unnamed");
}
