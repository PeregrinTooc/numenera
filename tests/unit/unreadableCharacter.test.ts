import { describe, it, expect } from "vitest";
import {
  isUnreadableCharacter,
  serializeUnreadable,
  unreadableFilename,
} from "@/app/unreadableCharacter";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { FULL_CHARACTER } from "@/data/mockCharacters";

describe("isUnreadableCharacter", () => {
  it("treats nothing stored as readable", () => {
    expect(isUnreadableCharacter(null)).toBe(false);
  });

  it("treats a complete character as readable", () => {
    expect(isUnreadableCharacter(FULL_CHARACTER)).toBe(false);
  });

  it("treats an incomplete object as readable because the sanitizer repairs it", () => {
    expect(isUnreadableCharacter({ name: "Only a name" })).toBe(false);
  });

  it.each([["{broken json"], [42], [["a"]]])("treats %j as unreadable", (raw) => {
    expect(isUnreadableCharacter(raw)).toBe(true);
  });
});

describe("serializeUnreadable and unreadableFilename", () => {
  it("keeps text exactly as stored", () => {
    expect(serializeUnreadable("{broken")).toBe("{broken");
  });

  it("serializes objects as indented JSON", () => {
    expect(serializeUnreadable({ a: 1 })).toBe('{\n  "a": 1\n}');
  });

  it("names the file after the date", () => {
    expect(unreadableFilename(FIRST_CHARACTER_ID, new Date("2026-03-04T10:00:00Z"))).toBe(
      "numenera-unreadable-character-2026-03-04.json"
    );
  });
});
