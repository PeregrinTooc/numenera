import { html, TemplateResult } from "lit-html";
import { Character, EditCharacter } from "@/types/character";
import { RecoveryRolls } from "./RecoveryRolls.js";
import { DamageTrack } from "./DamageTrack.js";

export class RecoveryDamageSection {
  private recoveryRolls: RecoveryRolls;
  private damageTrack: DamageTrack;

  constructor(character: Character, edit: EditCharacter) {
    this.recoveryRolls = new RecoveryRolls(character.recoveryRolls, (field, value) => {
      const key = field === "recoveryModifier" ? "modifier" : field;
      edit((current) => ({
        ...current,
        recoveryRolls: { ...current.recoveryRolls, [key]: value },
      }));
    });

    this.damageTrack = new DamageTrack(character.damageTrack, (impairment) =>
      edit((current) => ({ ...current, damageTrack: { ...current.damageTrack, impairment } }))
    );
  }

  render(): TemplateResult {
    return html`
      <div
        data-testid="recovery-damage-section"
        class="section-box grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        ${this.recoveryRolls.render()} ${this.damageTrack.render()}
      </div>
    `;
  }
}
