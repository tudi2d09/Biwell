import { describe, expect, it } from "vitest";
import { addDays, formatWibDateTime, formatWibTime, wibDate } from "./dates";

describe("formatWibDateTime", () => {
  it("format dd/mm/yyyy hh:mm dalam WIB", () => {
    expect(formatWibDateTime(new Date("2026-11-17T05:05:00Z"))).toBe("17/11/2026 12:05");
    expect(formatWibTime(new Date("2026-11-17T05:05:00Z"))).toBe("12:05");
  });
});

describe("wibDate", () => {
  it("23.30 WIB masih tanggal yang sama", () => {
    expect(wibDate(new Date("2026-11-17T16:30:00Z"))).toBe("2026-11-17");
  });
  it("00.10 WIB sudah tanggal berikutnya", () => {
    expect(wibDate(new Date("2026-11-17T17:10:00Z"))).toBe("2026-11-18");
  });
});

describe("addDays", () => {
  it("melewati akhir bulan", () => expect(addDays("2026-11-30", 1)).toBe("2026-12-01"));
  it("mundur 29 hari", () => expect(addDays("2026-11-17", -29)).toBe("2026-10-19"));
});
