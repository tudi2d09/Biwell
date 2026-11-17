import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { images } from "@/db/schema";
import { assertUser } from "./errors";

export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MAX_IMAGE_BYTES = 1_000_000;

export async function saveImage(db: Db, input: { mime: string; data: Uint8Array }): Promise<string> {
  assertUser(ALLOWED_IMAGE_TYPES.includes(input.mime), "Gambar harus berformat PNG, JPG, atau WEBP");
  assertUser(input.data.byteLength > 0, "File gambar kosong");
  assertUser(input.data.byteLength <= MAX_IMAGE_BYTES, "Ukuran gambar maksimal 1 MB");
  const [row] = await db.insert(images).values({ mime: input.mime, data: input.data }).returning({ id: images.id });
  return row.id;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getImage(db: Db, id: string): Promise<{ mime: string; data: Uint8Array } | null> {
  if (!UUID_RE.test(id)) return null;
  const [row] = await db.select({ mime: images.mime, data: images.data }).from(images).where(eq(images.id, id));
  return row ?? null;
}

export function imageUrl(id: string | null): string | null {
  return id ? `/api/gambar/${id}` : null;
}
