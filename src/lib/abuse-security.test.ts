import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { deviceLabel, waveReferenceSchema } from "./abuse-security";

describe("Wave verification", () => {
  test("normalizes a reference so whitespace and case cannot hide reuse", () => {
    assert.equal(waveReferenceSchema.parse(" ab12 cd34 "), "AB12CD34");
  });
  test("rejects empty and malformed transaction references", () => {
    for (const value of ["", "12345", "a".repeat(81), "FAKE<script>"]) assert.equal(waveReferenceSchema.safeParse(value).success, false);
  });
});
describe("server-derived device labels", () => {
  test("distinguishes iPhone Chrome from desktop Chrome", () => {
    assert.equal(deviceLabel("Mozilla iPhone CriOS/120 Safari/605"), "Chrome · iPhone / iPad");
    assert.equal(deviceLabel("Windows Chrome/120 Safari/537"), "Chrome · Windows");
  });
});