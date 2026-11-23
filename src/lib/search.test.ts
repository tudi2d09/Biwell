import { describe, expect, it } from "vitest";
import { matchesSearch } from "./search";

describe("matchesSearch", () => {
  it("kata kunci kosong cocok dengan semua menu", () => {
    expect(matchesSearch("Ayam bakar bali", "")).toBe(true);
    expect(matchesSearch("Ayam bakar bali", "   ")).toBe(true);
  });

  it("tidak peka huruf besar/kecil", () => {
    expect(matchesSearch("Ayam Bakar Bali", "ayam BAKAR")).toBe(true);
  });

  it("semua kata harus ada, urutan bebas", () => {
    expect(matchesSearch("Ayam bakar bali", "bali ayam")).toBe(true);
    expect(matchesSearch("Ayam bakar bali", "ayam goreng")).toBe(false);
  });

  it("cocok dengan sebagian kata", () => {
    expect(matchesSearch("Ikan rica rica", "ric")).toBe(true);
  });

  it("mengabaikan tanda baca dan spasi ganda", () => {
    expect(matchesSearch("Ayam rica-rica + nasi", "rica rica nasi")).toBe(true);
    expect(matchesSearch("Es Teh Manis", "es  teh")).toBe(true);
  });

  it("bisa mencocokkan teks tambahan (kategori/deskripsi)", () => {
    expect(matchesSearch(["Tempe penyet", "Makanan", "dengan sambal bawang"], "sambal")).toBe(true);
  });
});
