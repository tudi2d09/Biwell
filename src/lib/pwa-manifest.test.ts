import { describe, expect, it } from "vitest";
import { buildManifest } from "./pwa-manifest";

describe("buildManifest", () => {
  it("aplikasi pembeli membuka beranda pemesanan", () => {
    const m = buildManifest("pembeli");
    expect(m).toMatchObject({ id: "/", name: "YANBENJO", start_url: "/", scope: "/", display: "standalone" });
  });

  it("aplikasi pembeli tidak menampilkan pintasan ke halaman kasir", () => {
    const m = buildManifest("pembeli");
    expect(JSON.stringify(m)).not.toContain("/warung");
  });

  it("aplikasi kasir langsung membuka pesanan masuk dan tetap di halaman warung", () => {
    const m = buildManifest("kasir");
    expect(m).toMatchObject({ id: "/warung", name: "YANBENJO Kasir", start_url: "/warung", scope: "/warung" });
  });

  it("kedua aplikasi punya id berbeda agar bisa dipasang berdampingan", () => {
    expect(buildManifest("pembeli").id).not.toBe(buildManifest("kasir").id);
  });

  it("ikon kasir berbeda dari ikon pembeli, masing-masing 192, 512, dan maskable", () => {
    for (const app of ["pembeli", "kasir"] as const) {
      const icons = buildManifest(app).icons!;
      expect(icons.map((i) => `${i.sizes}:${i.purpose}`)).toEqual(["192x192:any", "512x512:any", "512x512:maskable"]);
    }
    expect(buildManifest("kasir").icons![0].src).not.toBe(buildManifest("pembeli").icons![0].src);
  });
});
