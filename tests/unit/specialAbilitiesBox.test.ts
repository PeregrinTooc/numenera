// Unit tests for SpecialAbilities component - Add Special Ability Button
import { SpecialAbilities } from "@/components/SpecialAbilities";
import { SpecialAbility } from "@/types/character";
import { testContainerAddButton } from "./helpers/containerTestSuite.js";

testContainerAddButton<SpecialAbility>({
  componentName: "SpecialAbilities",
  createComponent: (character) => new SpecialAbilities(character, vi.fn()),
  addButtonTestId: "add-special-ability-button",
  collectionKey: "specialAbilities",
  mockItems: [
    { name: "Mind Shield", source: "Nano Ability", description: "Protect your mind" },
    { name: "Fire Blast", source: "Focus", description: "Unleash fire at enemies" },
  ],
});
