import { ChevronIcon } from "@/components/icons";
import { PaymentSummaryCards } from "@/components/warung/PaymentSummaryCards";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { getPaymentHistory } from "@/server/reports";
import { UserError } from "@/server/errors";
import { formatWibDateTime, wibDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";

export const metadata = { title: "Riwayat pembayaran — Biwell Shot" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function HistoryPage({ searchParams }: PageProps<"/toko/riwayat">) {
  await requireAdmin();
  const sp = await searchParams;
  const db = await requestDb();
  const today = wibDate(new Date());
  const from = typeof sp.dari === "string" && DATE_RE.test(sp.dari) ? sp.dari : today;
  const to = typeof sp.sampai === "string" && DATE_RE.test(sp.sampai) ? sp.sampai : from;
  const method = sp.metode === "CASH" || sp.metode === "QRIS" ? sp.metode : undefined;

  let history: Awaited<ReturnType<typeof getPaymentHistory>> | null = null;
  let error: string | null = null;
  try {
    history = await getPaymentHistory(db, { from, to, method });
  } catch (err) {
    if (!(err instanceof UserError)) throw err;
    error = err.message;
  }

  return (
    <div className="toko-isi max-w-4xl">
      <h1>Riwayat pembayaran</h1>
      <form className="mt-5 grid grid-cols-2 items-end gap-2.5 sm:flex sm:flex-wrap">
        <label className="min-w-0">
          <span className="font-semibold">Dari</span>
          <input type="date" name="dari" defaultValue={from} className="isian" />
        </label>
        <label className="min-w-0">
          <span className="font-semibold">Sampai</span>
          <input type="date" name="sampai" defaultValue={to} className="isian" />
        </label>
        <label className="min-w-0 sm:w-36">
          <span className="font-semibold">Metode</span>
          <select name="metode" defaultValue={method ?? ""} className="isian">
            <option value="">Semua</option>
            <option value="CASH">Cash</option>
            <option value="QRIS">QRIS</option>
          </select>
        </label>
        <button className="tombol tombol-jeruk">Tampilkan</button>
      </form>

      {!history ? (
        <p role="alert" className="kabar kabar-salah mt-6">
          {error}
        </p>
      ) : (
        <>
          <section aria-label="Uang masuk" className="panel panel-isi mt-6">
            <PaymentSummaryCards summary={history.summary} />
          </section>
          {history.orders.length === 0 ? (
            <p className="py-12 text-center text-kulit-muda">Belum ada pembayaran pada tanggal ini.</p>
          ) : (
            <ul className="mt-6 divide-y divide-kulit/12 border-y border-kulit/12">
              {history.orders.map((o) => (
                <li key={o.id}>
                  <details className="group">
                    <summary className="flex min-h-16 list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
                      <span className="tiket-nomor !text-xl">{o.number}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{o.customerName}</span>
                        <span className="block text-[0.9375rem] tabular-nums text-kulit-muda">{o.paidAt ? formatWibDateTime(new Date(o.paidAt)) : ""}</span>
                      </span>
                      <span className="text-right">
                        <span className="block font-semibold tabular-nums">{formatRupiah(o.total)}</span>
                        <span className="block text-[0.9375rem] text-kulit-muda">{o.paymentMethod === "CASH" ? "Cash" : "QRIS"}</span>
                      </span>
                      <ChevronIcon className="h-5 w-5 text-kulit-muda transition-transform duration-200 group-open:rotate-180" />
                    </summary>
                    <ul className="pb-4 text-kulit-muda">
                      {o.items.map((i) => (
                        <li key={i.menuId}>
                          {i.quantity} × {i.menuName} ({formatRupiah(i.unitPrice)})
                        </li>
                      ))}
                      {o.note && <li className="[overflow-wrap:anywhere]">Catatan: {o.note}</li>}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
