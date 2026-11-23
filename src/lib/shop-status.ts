import { wibDate } from "./dates";

export const CLOSED_MESSAGE_SAME_DAY = "Maaf kak, tolong pesan saat kami buka besok ya";
export const CLOSED_MESSAGE_NEXT_DAY = "Maaf kak, kami sebentar lagi siap";

/**
 * Pesan untuk pembeli saat warung tutup.
 * Hari yang sama dengan saat ditutup → "buka besok"; sudah berganti hari (WIB) → "sebentar lagi siap".
 */
export function closedMessage(closedAt: Date | null, now: Date): string {
  if (closedAt && wibDate(closedAt) === wibDate(now)) return CLOSED_MESSAGE_SAME_DAY;
  return CLOSED_MESSAGE_NEXT_DAY;
}
