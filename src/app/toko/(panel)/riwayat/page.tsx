import { PaymentSummaryCards } from "@/components/warung/PaymentSummaryCards";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { getPaymentHistory } from "@/server/reports";
import { UserError } from "@/server/errors";
import { formatWibDateTime, wibDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";

export const metadata = { title: "Riwayat pembayaran — Biwell Shot" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const field = "rounded-xl border-2 border-garis bg-white px-3 py-2";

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
  const content = history ? (
      <>
        <div className="mt-4">
          <PaymentSummaryCards summary={history.summary} />
        </div>
        {history.orders.length === 0 ? (
          <p className="mt-8 text-center text-abu">Belum ada pembayaran pada tanggal ini.</p>
        ) : (
          <ul className="mt-4 divide-y divide-garis rounded-2xl bg-white border border-garis">
            {history.orders.map((o) => (
              <li key={o.id}>
                <details className="group px-4 py-3">
                  <summary className="flex cursor-pointer list-none items-center gap-3">
                    <span className="rounded-lg bg-kunyit px-2 font-extrabold tabular-nums">{o.number}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold truncate">{o.customerName}</span>
                      <span className="block text-sm text-abu">{o.paidAt ? formatWibDateTime(new Date(o.paidAt)) : ""}</span>
                    </span>
                    <span className="text-right">
                      <span className="block font-extrabold tabular-nums">{formatRupiah(o.total)}</span>
                      <span className="text-sm font-semibold">{o.paymentMethod === "CASH" ? "Cash" : "QRIS"}</span>
                    </span>
                  </summary>
                  <ul className="mt-2 pl-2 text-sm text-abu">
                    {o.items.map((i) => (
                      <li key={i.menuId}>
                        {i.quantity} × {i.menuName} ({formatRupiah(i.unitPrice)})
                      </li>
                    ))}
                    {o.note && <li>Catatan: {o.note}</li>}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </>
    ) : (
      <p className="mt-4 rounded-xl bg-sambal-muda px-4 py-3 font-semibold text-sambal">{error}</p>
    );

  return (
    <div className="px-4 py-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Riwayat pembayaran</h1>
      <form className="mt-3 flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm font-semibold">
          Dari
          <input type="date" name="dari" defaultValue={from} className={field} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Sampai
          <input type="date" name="sampai" defaultValue={to} className={field} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Metode
          <select name="metode" defaultValue={method ?? ""} className={field}>
            <option value="">Semua</option>
            <option value="CASH">Cash</option>
            <option value="QRIS">QRIS</option>
          </select>
        </label>
        <button className="rounded-xl bg-daun px-4 py-2.5 font-bold text-white">Tampilkan</button>
      </form>
      {content}
    </div>
  );
}
