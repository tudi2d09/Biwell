import { describe, expect, it } from "vitest";
import { parseDecimal } from "./parse";

describe("parseDecimal", () => {
  it("angka bulat", () => expect(parseDecimal("2000")).toBe(2000));
  it("koma desimal gaya Indonesia", () => expect(parseDecimal("1,5")).toBe(1.5));
  it("titik desimal", () => expect(parseDecimal("1.5")).toBe(1.5));
  it("spasi di sekitar diabaikan", () => expect(parseDecimal(" 12 ")).toBe(12));
  it("kosong → NaN", () => expect(parseDecimal("")).toBeNaN());
  it("teks → NaN", () => expect(parseDecimal("abc")).toBeNaN());
  it("null → NaN", () => expect(parseDecimal(null)).toBeNaN());
});
