import Link from "next/link";
import { PaymentSummaryCards } from "@/components/warung/PaymentSummaryCards";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { getDailyReport, getThirtyDayReport } from "@/server/reports";
import { wibDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";
import type { MenuSales } from "@/lib/report";

export const metadata = { title: "Laporan — YANBENJO" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatDate(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function Ranking({ rows, empty }: { rows: MenuSales[]; empty: string }) {
  if (rows.length === 0) return <p className="mt-4 text-abu">{empty}</p>;
  return (
    <table className="mt-3 w-full rounded-2xl bg-white border border-garis text-left">
      <thead className="text-sm text-abu">
        <tr>
          <th className="px-4 py-2 font-semibold">Peringkat</th>
          <th className="py-2 font-semibold">Menu</th>
          <th className="py-2 text-right font-semibold">Porsi</th>
          <th className="px-4 py-2 text-right font-semibold">Pendapatan</th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((r, i) => (
          <tr key={r.menuId} className="border-t border-garis">
            <td className="px-4 py-2">{i + 1}</td>
            <td className="py-2 font-semibold">{r.name}</td>
            <td className="py-2 text-right">{r.quantity}</td>
            <td className="px-4 py-2 text-right">{formatRupiah(r.revenue)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function ReportPage({ searchParams }: PageProps<"/warung/laporan">) {
  await requireAdmin();
  const sp = await searchParams;
  const db = await requestDb();
  const tab = sp.jenis === "30hari" ? "30hari" : "harian";
  const date = typeof sp.tanggal === "string" && DATE_RE.test(sp.tanggal) ? sp.tanggal : wibDate(new Date());

  const tabs = [
    { id: "harian", label: "Harian" },
    { id: "30hari", label: "30 hari" },
  ];

  return (
    <div className="px-4 py-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Laporan</h1>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <nav className="flex gap-2" aria-label="Jenis laporan">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/warung/laporan?jenis=${t.id}&tanggal=${date}`}
              aria-current={tab === t.id ? "page" : undefined}
              className={`rounded-xl px-4 py-2 font-semibold ${tab === t.id ? "bg-tinta text-white" : "bg-white border border-garis"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <form className="flex items-end gap-2">
          <input type="hidden" name="jenis" value={tab} />
          <label className="grid gap-1 text-sm font-semibold">
            {tab === "harian" ? "Tanggal" : "Sampai tanggal"}
            <input type="date" name="tanggal" defaultValue={date} className="rounded-xl border-2 border-garis bg-white px-3 py-2" />
          </label>
          <button className="rounded-xl bg-daun px-4 py-2.5 font-bold text-white">Tampilkan</button>
        </form>
      </div>

      {tab === "harian" ? <Daily date={date} db={db} /> : <Monthly date={date} db={db} />}
    </div>
  );
}

async function Daily({ date, db }: { date: string; db: Awaited<ReturnType<typeof requestDb>> }) {
  const r = await getDailyReport(db, date);
  return (
    <section className="mt-6">
      <h2 className="text-lg font-bold">{formatDate(date)}</h2>
      <div className="mt-3">
        <PaymentSummaryCards summary={r.payments} />
      </div>
      <h3 className="mt-6 font-bold">Menu terlaris hari ini</h3>
      <Ranking rows={r.menuRanking} empty="Belum ada penjualan pada tanggal ini." />
    </section>
  );
}

async function Monthly({ date, db }: { date: string; db: Awaited<ReturnType<typeof requestDb>> }) {
  const r = await getThirtyDayReport(db, date);
  const sold = r.ranking.some((m) => m.quantity > 0);
  return (
    <section className="mt-6">
      <h2 className="text-lg font-bold">
        {formatDate(r.startDate)} sampai {formatDate(r.endDate)}
      </h2>
      {sold && r.best && r.worst && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-daun p-4 text-white">
            <p className="text-sm font-semibold text-white/80">Paling laku</p>
            <p className="mt-1 text-2xl font-extrabold">{r.best.name}</p>
            <p className="tabular-nums">
              {r.best.quantity} porsi, {formatRupiah(r.best.revenue)}
            </p>
          </div>
          <div className="rounded-2xl bg-white border-2 border-sambal p-4">
            <p className="text-sm font-semibold text-sambal">Paling tidak laku</p>
            <p className="mt-1 text-2xl font-extrabold">{r.worst.name}</p>
            <p className="tabular-nums">
              {r.worst.quantity} porsi, {formatRupiah(r.worst.revenue)}
            </p>
          </div>
        </div>
      )}
      <div className="mt-4">
        <PaymentSummaryCards summary={r.payments} />
      </div>
      <h3 className="mt-6 font-bold">Peringkat semua menu</h3>
      <Ranking rows={sold ? r.ranking : []} empty="Belum ada penjualan dalam 30 hari ini." />
    </section>
  );
}
