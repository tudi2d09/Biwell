/**
 * Perkecil foto di perangkat sebelum diunggah (foto HP biasanya 3–5 MB, batas server 1 MB).
 * `png: true` untuk gambar tajam seperti QRIS.
 */
export async function resizeImage(file: File, opts: { maxSize?: number; png?: boolean } = {}): Promise<File> {
  const maxSize = opts.maxSize ?? 900;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  if (!opts.png) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const type = opts.png ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal memproses gambar"))), type, 0.82),
  );
  return new File([blob], opts.png ? "gambar.png" : "gambar.jpg", { type });
}

/** Ganti file di <input type="file"> dengan versi yang sudah diperkecil. */
export async function shrinkFileInput(el: HTMLInputElement, opts?: { maxSize?: number; png?: boolean }) {
  const file = el.files?.[0];
  if (!file) return;
  const small = await resizeImage(file, opts);
  const dt = new DataTransfer();
  dt.items.add(small);
  el.files = dt.files;
}
