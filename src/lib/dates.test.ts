import { describe, expect, it } from "vitest";
import { addDays, describeWhen, formatDay, formatWibDateTime, formatWibTime, wibDate } from "./dates";

describe("formatWibDateTime", () => {
  it("format dd/mm/yyyy hh:mm dalam WITA", () => {
    expect(formatWibDateTime(new Date("2026-11-17T04:05:00Z"))).toBe("17/11/2026 12:05");
    expect(formatWibTime(new Date("2026-11-17T04:05:00Z"))).toBe("12:05");
  });
});

describe("wibDate", () => {
  it("23.30 WITA masih tanggal yang sama", () => {
    expect(wibDate(new Date("2026-11-17T15:30:00Z"))).toBe("2026-11-17");
  });
  it("00.10 WITA sudah tanggal berikutnya", () => {
    expect(wibDate(new Date("2026-11-17T16:10:00Z"))).toBe("2026-11-18");
  });
});

describe("addDays", () => {
  it("melewati akhir bulan", () => expect(addDays("2026-11-30", 1)).toBe("2026-12-01"));
  it("mundur 29 hari", () => expect(addDays("2026-11-17", -29)).toBe("2026-10-19"));
});

describe("describeWhen", () => {
  const now = new Date("2026-11-27T15:00:00+08:00");
  it("hari ini", () => expect(describeWhen(new Date("2026-11-27T21:00:00+08:00"), now)).toBe("pukul 21:00"));
  it("besok", () => expect(describeWhen(new Date("2026-11-28T08:00:00+08:00"), now)).toBe("besok pukul 08:00"));
  it("lebih jauh", () => expect(describeWhen(new Date("2026-11-30T08:00:00+08:00"), now)).toBe("30/11/2026 08:00"));
});

describe("formatDay", () => {
  it("menulis tanggal yang sama di zona waktu mana pun", () => {
    expect(formatDay("2026-12-14", "hari")).toBe("Senin, 14 Desember");
    expect(formatDay("2026-12-14", "pendek")).toBe("14 Des");
    expect(formatDay("2026-01-01")).toBe("1 Januari 2026");
  });
});
