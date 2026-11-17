import { describe, expect, it } from "vitest";
import { formatOrderNumber } from "./order-number";

describe("formatOrderNumber", () => {
  it("#001 untuk pesanan pertama", () => expect(formatOrderNumber(1)).toBe("#001"));
  it("#042", () => expect(formatOrderNumber(42)).toBe("#042"));
  it("#1000 bila lewat 999", () => expect(formatOrderNumber(1000)).toBe("#1000"));
});
