import { TIME_ZONE } from "@/lib/dates";
import { Notice } from "./pembeli/Notice";

const timeFormat = new Intl.DateTimeFormat("id-ID", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false });

/** Layar untuk pembeli saat toko tutup: botolnya ikut rebahan. */
export function ClosedScreen({ message, shopName, opensAt }: { message: string; shopName: string; opensAt: Date | null }) {
  return (
    <Notice
      title={message}
      picture={
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/ui/botol-tidur.webp" alt="" width={802} height={420} className="w-[min(78vw,400px)]" />
      }
    >
      <p>{shopName} sedang tutup, jadi pesanan belum bisa diterima.</p>
      {opensAt && <p className="mt-2 font-semibold text-kulit">Buka lagi pukul {timeFormat.format(opensAt)} WITA.</p>}
    </Notice>
  );
}
