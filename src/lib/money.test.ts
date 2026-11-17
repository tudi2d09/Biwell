import { describe, expect, it } from "vitest";
import { formatRupiah, roundUpToThousand } from "./money";

describe("roundUpToThousand", () => {
  it("Rp15.100 → Rp16.000", () => expect(roundUpToThousand(15100)).toBe(16000));
  it("Rp15.000 tetap Rp15.000", () => expect(roundUpToThousand(15000)).toBe(15000));
  it("0 tetap 0", () => expect(roundUpToThousand(0)).toBe(0));
  it("noise floating point di bawah 0,01 diabaikan", () =>
    expect(roundUpToThousand(11000.000000000002)).toBe(11000));
});

describe("formatRupiah", () => {
  it("memakai titik sebagai pemisah ribuan", () => expect(formatRupiah(27000)).toBe("Rp27.000"));
  it("nol", () => expect(formatRupiah(0)).toBe("Rp0"));
  it("jutaan", () => expect(formatRupiah(1250000)).toBe("Rp1.250.000"));
});
