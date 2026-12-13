import Link from "next/link";
import { Bottle } from "@/components/pembeli/Bottle";
import { Notice } from "@/components/pembeli/Notice";

export default function OrderNotFound() {
  return (
    <Notice picture={<Bottle level={0} className="h-[min(40dvh,340px)]" />} title="Pesanan tidak ditemukan.">
      <p>Periksa lagi tautannya. Kalau pesananmu sudah lama, tanyakan langsung ke toko.</p>
      <Link href="/" className="tombol tombol-jeruk mt-6 text-lg">
        Buat pesanan baru
      </Link>
    </Notice>
  );
}
