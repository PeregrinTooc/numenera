// The section components of the character sheet and how they are rendered.

import { TemplateResult } from "lit-html";
import { Character, EditCharacter } from "@/types/character";
import { applyFieldUpdate } from "@/utils/characterFieldUpdate";
import { SectionId } from "@/types/layout";
import { BasicInfo } from "@/components/BasicInfo";
import { Stats } from "@/components/Stats";
import { RecoveryDamageSection } from "@/components/RecoveryDamageSection";
import { Abilities } from "@/components/Abilities";
import { SpecialAbilities } from "@/components/SpecialAbilities";
import { Attacks } from "@/components/Attacks";
import { CyphersBox } from "@/components/CyphersBox";
import { ItemsBox } from "@/components/ItemsBox";
import { BottomTextFields } from "@/components/BottomTextFields";

export class SheetSections {
  private basicInfo: BasicInfo;
  private bottomTextFields: BottomTextFields;
  private itemsBox: ItemsBox;
  private attacks: Attacks;
  private cyphersBox: CyphersBox;
  private stats: Stats;
  private abilities: Abilities;
  private specialAbilities: SpecialAbilities;
  private recoveryDamageSection: RecoveryDamageSection;

  constructor(character: Character, edit: EditCharacter) {
    const onFieldUpdate = (field: string, value: string | number): void =>
      edit((current) => applyFieldUpdate(current, field, value));

    this.basicInfo = new BasicInfo(character, onFieldUpdate);
    this.bottomTextFields = new BottomTextFields(character, edit);
    this.itemsBox = new ItemsBox(character, onFieldUpdate, edit);
    this.attacks = new Attacks(character, onFieldUpdate, edit);
    this.cyphersBox = new CyphersBox(character, onFieldUpdate, edit);
    this.stats = new Stats(character, onFieldUpdate);

    this.abilities = new Abilities(character, edit);
    this.specialAbilities = new SpecialAbilities(character, edit);
    this.recoveryDamageSection = new RecoveryDamageSection(character, edit);
  }

  getSectionTemplate(sectionId: SectionId): TemplateResult {
    switch (sectionId) {
      case "basicInfo":
        return this.basicInfo.render();
      case "stats":
        return this.stats.render();
      case "recoveryDamage":
        return this.recoveryDamageSection.render();
      case "abilities":
        return this.abilities.render();
      case "specialAbilities":
        return this.specialAbilities.render();
      case "attacks":
        return this.attacks.render();
      case "cyphers":
        return this.cyphersBox.render();
      case "items":
        return this.itemsBox.render();
      case "background":
        return this.bottomTextFields.renderBackground();
      case "notes":
        return this.bottomTextFields.renderNotes();
    }
  }
}
