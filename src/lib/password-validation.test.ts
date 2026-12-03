import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { passwordRules, passwordStrength, signupSchema, strongPasswordSchema } from "./password-validation";

const expect = (actual: unknown) => ({ toBe: (expected: unknown) => assert.equal(actual, expected) });

describe("password requirements", () => {
  it("requires at least 8 characters", () => {
    expect(strongPasswordSchema.safeParse("Abc12!x").success).toBe(false);
    expect(strongPasswordSchema.safeParse("Abc12!xy").success).toBe(true);
  });
  it("requires an uppercase letter", () => {
    expect(strongPasswordSchema.safeParse("abc12!xy").success).toBe(false);
  });
  it("requires a digit", () => {
    expect(strongPasswordSchema.safeParse("Abcde!xy").success).toBe(false);
  });
  it("requires a special character, not whitespace", () => {
    expect(strongPasswordSchema.safeParse("Abc12 xy").success).toBe(false);
    expect(strongPasswordSchema.safeParse("Abc12@xy").success).toBe(true);
  });
  it("requires matching confirmation", () => {
    expect(signupSchema.safeParse({ email: "student@gmail.com", password: "Abc12!xy", confirmation: "Abc12!xz" }).success).toBe(false);
    expect(signupSchema.safeParse({ email: "student@gmail.com", password: "Abc12!xy", confirmation: "Abc12!xy" }).success).toBe(true);
  });
  it("reports strength from the satisfied rules", () => {
    expect(passwordStrength("abc")).toBe("faible");
    expect(passwordStrength("abcdefgh1")).toBe("moyen");
    expect(passwordStrength("Abc12!xy")).toBe("fort");
    expect(passwordRules.every((rule) => rule.test("Abc12!xy"))).toBe(true);
  });
});