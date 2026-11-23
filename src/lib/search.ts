function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** true bila semua kata di `query` ada di teks (tidak peka huruf besar/kecil, tanda baca diabaikan). */
export function matchesSearch(text: string | Array<string | null | undefined>, query: string): boolean {
  const words = normalize(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalize((Array.isArray(text) ? text.filter(Boolean).join(" ") : text) ?? "");
  return words.every((w) => haystack.includes(w));
}
