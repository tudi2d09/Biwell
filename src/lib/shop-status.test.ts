import { describe, expect, it } from "vitest";
import { CLOSED_MESSAGE_NEXT_DAY, CLOSED_MESSAGE_SAME_DAY, closedMessage } from "./shop-status";

describe("closedMessage", () => {
  it("masih di hari yang sama dengan saat ditutup", () => {
    const closedAt = new Date("2026-11-23T14:00:00Z"); // 21.00 WIB
    const now = new Date("2026-11-23T16:30:00Z"); // 23.30 WIB
    expect(closedMessage(closedAt, now)).toBe("Maaf kak, tolong pesan saat kami buka besok ya");
    expect(CLOSED_MESSAGE_SAME_DAY).toBe("Maaf kak, tolong pesan saat kami buka besok ya");
  });

  it("sudah berganti hari (WIB) sejak ditutup", () => {
    const closedAt = new Date("2026-11-23T14:00:00Z"); // 21.00 WIB tgl 23
    const now = new Date("2026-11-23T17:10:00Z"); // 00.10 WIB tgl 24
    expect(closedMessage(closedAt, now)).toBe("Maaf kak, kami sebentar lagi siap");
    expect(CLOSED_MESSAGE_NEXT_DAY).toBe("Maaf kak, kami sebentar lagi siap");
  });

  it("waktu tutup tidak diketahui dianggap sudah berganti hari", () => {
    expect(closedMessage(null, new Date())).toBe(CLOSED_MESSAGE_NEXT_DAY);
  });
});
