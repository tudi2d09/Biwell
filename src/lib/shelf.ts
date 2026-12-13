/** Botol terbanyak yang digambar di rak. Selebihnya ditulis sebagai angka. */
export const MAX_ON_SHELF = 12;

/** Lebar rak yang aman di layar HP, dalam persen tinggi rak. */
export const SHELF_WIDTH = 110;

/** Lebar botol ukuran penuh (skala 1), dalam persen tinggi rak. */
const BOTTLE_WIDTH = 42;

export type ShelfSlot = {
  /** Geser mendatar dari tengah rak, persen tinggi rak. */
  x: number;
  /** Naik dari papan rak, persen tinggi rak. Makin belakang makin tinggi. */
  y: number;
  scale: number;
  /** 0 = baris paling depan. */
  row: number;
};

/** Botol per baris, dari depan ke belakang. Baris dibuat pendek supaya labelnya tetap terbaca. */
const ROWS: number[][] = [[1], [2], [3], [2, 2], [3, 2], [3, 3], [4, 3], [3, 3, 2], [3, 3, 3], [4, 3, 3], [4, 4, 3], [4, 4, 4]];

/** Skala botol menurut banyaknya botol di baris terdepan. */
const SCALE = [0, 1, 0.94, 0.86, 0.76];
/** Kenaikan dan pengecilan tiap baris ke belakang. */
const LIFT = [0, 14, 26];
const SHRINK = [1, 0.92, 0.85];

/** Susunan botol di rak: sampai 3 satu baris, lebih dari itu baris tambahan mengisi sela di belakangnya. */
export function shelfLayout(quantity: number): { slots: ShelfSlot[]; width: number } {
  const n = Math.min(Math.max(1, Math.floor(quantity) || 1), MAX_ON_SHELF);
  const rows = ROWS[n - 1];
  const scale = SCALE[rows[0]];
  const bottle = BOTTLE_WIDTH * scale;
  const pitch = rows[0] === 1 ? 0 : Math.min(bottle * 1.03, (SHELF_WIDTH - bottle) / (rows[0] - 1 + (rows.length > 1 ? 0.5 : 0)));
  const slots = rows.flatMap((count, row) => {
    // Baris yang sama banyak digeser berlawanan arah supaya tidak saling menutupi.
    const paired = count === rows[row - 1] || count === rows[row + 1];
    const nudge = paired ? (row % 2 ? pitch / 4 : -pitch / 4) : 0;
    return Array.from({ length: count }, (_, i) => ({ x: (i - (count - 1) / 2) * pitch + nudge, y: LIFT[row], scale: scale * SHRINK[row], row }));
  });
  return { slots, width: Math.max(...slots.map((s) => Math.abs(s.x) * 2 + BOTTLE_WIDTH * s.scale)) };
}
