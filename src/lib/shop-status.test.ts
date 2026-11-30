import { describe, expect, it } from "vitest";
import {
  CLOSED_MESSAGE_NEXT_DAY,
  CLOSED_MESSAGE_SAME_DAY,
  closedMessage,
  isValidTime,
  nextScheduleChange,
  shopStatus,
  type ShopStatusInput,
} from "./shop-status";

describe("closedMessage", () => {
  it("masih di hari yang sama dengan saat ditutup", () => {
    const closedAt = new Date("2026-11-23T13:00:00Z"); // 21.00 WITA
    const now = new Date("2026-11-23T15:30:00Z"); // 23.30 WITA
    expect(closedMessage(closedAt, now)).toBe("Maaf kak, tolong pesan saat kami buka besok ya");
    expect(CLOSED_MESSAGE_SAME_DAY).toBe("Maaf kak, tolong pesan saat kami buka besok ya");
  });

  it("sudah berganti hari (WITA) sejak ditutup", () => {
    const closedAt = new Date("2026-11-23T13:00:00Z"); // 21.00 WITA tgl 23
    const now = new Date("2026-11-23T16:10:00Z"); // 00.10 WITA tgl 24
    expect(closedMessage(closedAt, now)).toBe("Maaf kak, kami sebentar lagi siap");
    expect(CLOSED_MESSAGE_NEXT_DAY).toBe("Maaf kak, kami sebentar lagi siap");
  });

  it("waktu tutup tidak diketahui dianggap sudah berganti hari", () => {
    expect(closedMessage(null, new Date())).toBe(CLOSED_MESSAGE_NEXT_DAY);
  });
});

// Waktu WITA → Date (WITA = UTC+8).
const wib = (s: string) => new Date(`${s}:00+08:00`);

const base: ShopStatusInput = {
  isOpen: true,
  closedAt: null,
  scheduleEnabled: true,
  openTime: "08:00",
  closeTime: "21:00",
  overrideUntil: null,
};

describe("isValidTime", () => {
  it("menerima HH:MM 24 jam", () => {
    expect(isValidTime("08:00")).toBe(true);
    expect(isValidTime("23:59")).toBe(true);
    expect(isValidTime("24:00")).toBe(false);
    expect(isValidTime("8:00")).toBe(false);
    expect(isValidTime("08.00")).toBe(false);
  });
});

describe("shopStatus dengan jadwal", () => {
  it("buka di antara jam buka dan jam tutup", () => {
    expect(shopStatus(base, wib("2026-11-27T08:00")).isOpen).toBe(true);
    expect(shopStatus(base, wib("2026-11-27T20:59")).isOpen).toBe(true);
  });

  it("tutup sebelum jam buka dan sejak jam tutup", () => {
    expect(shopStatus(base, wib("2026-11-27T07:59")).isOpen).toBe(false);
    expect(shopStatus(base, wib("2026-11-27T21:00")).isOpen).toBe(false);
  });

  it("status buka/tutup manual diabaikan bila jadwal aktif dan tidak ada penimpaan", () => {
    expect(shopStatus({ ...base, isOpen: false }, wib("2026-11-27T12:00")).isOpen).toBe(true);
  });

  it("setelah jam tutup: pesan 'buka besok'", () => {
    const s = shopStatus(base, wib("2026-11-27T22:00"));
    expect(s.message).toBe(CLOSED_MESSAGE_SAME_DAY);
    expect(s.nextChange).toEqual(wib("2026-11-28T08:00"));
  });

  it("pagi sebelum jam buka: pesan 'sebentar lagi siap'", () => {
    const s = shopStatus(base, wib("2026-11-28T06:30"));
    expect(s.message).toBe(CLOSED_MESSAGE_NEXT_DAY);
    expect(s.nextChange).toEqual(wib("2026-11-28T08:00"));
  });

  it("saat buka, perubahan berikutnya adalah jam tutup hari ini", () => {
    expect(shopStatus(base, wib("2026-11-27T12:00")).nextChange).toEqual(wib("2026-11-27T21:00"));
  });

  it("jadwal melewati tengah malam (16:00–02:00)", () => {
    const night = { ...base, openTime: "16:00", closeTime: "02:00" };
    expect(shopStatus(night, wib("2026-11-27T23:30")).isOpen).toBe(true);
    expect(shopStatus(night, wib("2026-11-28T01:59")).isOpen).toBe(true);
    expect(shopStatus(night, wib("2026-11-28T02:00")).isOpen).toBe(false);
    expect(shopStatus(night, wib("2026-11-28T15:00")).isOpen).toBe(false);
    // Tutup jam 03.00, buka lagi 16.00 hari yang sama → "sebentar lagi siap".
    expect(shopStatus(night, wib("2026-11-28T03:00")).message).toBe(CLOSED_MESSAGE_NEXT_DAY);
    expect(shopStatus(night, wib("2026-11-27T23:30")).nextChange).toEqual(wib("2026-11-28T02:00"));
  });

  it("tutup manual menimpa jadwal sampai waktu yang ditentukan", () => {
    const s = { ...base, isOpen: false, closedAt: wib("2026-11-27T15:00"), overrideUntil: wib("2026-11-28T08:00") };
    expect(shopStatus(s, wib("2026-11-27T16:00")).isOpen).toBe(false);
    expect(shopStatus(s, wib("2026-11-27T16:00")).manualOverride).toBe(true);
    expect(shopStatus(s, wib("2026-11-27T16:00")).message).toBe(CLOSED_MESSAGE_SAME_DAY);
    // Setelah waktu penimpaan lewat, jadwal berlaku lagi.
    expect(shopStatus(s, wib("2026-11-28T08:00")).isOpen).toBe(true);
  });

  it("buka manual di luar jam menimpa jadwal sampai jam tutup berikutnya", () => {
    const s = { ...base, isOpen: true, overrideUntil: wib("2026-11-27T21:00") };
    expect(shopStatus(s, wib("2026-11-27T07:00")).isOpen).toBe(true);
  });
});

describe("shopStatus tanpa jadwal", () => {
  it("mengikuti tombol buka/tutup manual", () => {
    const manual = { ...base, scheduleEnabled: false };
    expect(shopStatus(manual, wib("2026-11-27T23:00")).isOpen).toBe(true);
    const closed = { ...manual, isOpen: false, closedAt: wib("2026-11-27T20:00") };
    expect(shopStatus(closed, wib("2026-11-27T21:00")).message).toBe(CLOSED_MESSAGE_SAME_DAY);
    expect(shopStatus(closed, wib("2026-11-28T09:00")).message).toBe(CLOSED_MESSAGE_NEXT_DAY);
    expect(shopStatus(closed, wib("2026-11-28T09:00")).nextChange).toBeNull();
  });
});

describe("nextScheduleChange", () => {
  it("mencari perubahan jadwal berikutnya setelah waktu tertentu", () => {
    expect(nextScheduleChange(base, wib("2026-11-27T15:00"))).toEqual(wib("2026-11-27T21:00"));
    expect(nextScheduleChange(base, wib("2026-11-27T21:00"))).toEqual(wib("2026-11-28T08:00"));
  });
});
