import Link from "next/link";
import { PaymentSummaryCards } from "@/components/warung/PaymentSummaryCards";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { getDailyReport, getThirtyDayReport, type PeriodReport } from "@/server/reports";
import { wibDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";

export const metadata = { title: "Laporan — Biwell Shot" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatDate(d: string, short = false) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: short ? "short" : "long",
    ...(short ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
}

function percent(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—";
}

export default async function ReportPage({ searchParams }: PageProps<"/toko/laporan">) {
  await requireAdmin();
  const sp = await searchParams;
  const db = await requestDb();
  const tab = sp.jenis === "30hari" ? "30hari" : "harian";
  const date = typeof sp.tanggal === "string" && DATE_RE.test(sp.tanggal) ? sp.tanggal : wibDate(new Date());
  const report = tab === "harian" ? await getDailyReport(db, date) : await getThirtyDayReport(db, date);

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
              href={`/toko/laporan?jenis=${t.id}&tanggal=${date}`}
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

      <section className="mt-6">
        <h2 className="text-lg font-bold">
          {tab === "harian" ? formatDate(date) : `${formatDate(report.startDate)} sampai ${formatDate(report.endDate)}`}
        </h2>
        <Summary r={report} />
        {tab === "30hari" && <DailyTable r={report} />}
      </section>
    </div>
  );
}

function Summary({ r }: { r: PeriodReport }) {
  const { sales } = r;
  const stats = [
    { label: "Botol terjual", value: `${sales.bottles}`, sub: `${r.orders} pesanan`, tone: "bg-white" },
    { label: "Pendapatan", value: formatRupiah(sales.revenue), sub: sales.bottles ? `rata-rata ${formatRupiah(Math.round(sales.revenue / sales.bottles))}/botol` : "", tone: "bg-white" },
    { label: "HPP terjual", value: formatRupiah(sales.cost), sub: "biaya bahan botol yang laku", tone: "bg-white" },
    { label: "Laba kotor", value: formatRupiah(sales.profit), sub: `margin ${percent(sales.profit, sales.revenue)}`, tone: "bg-kunyit-muda" },
  ];
  return (
    <>
      <div className="mt-3 grid gap-3 grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-2xl border border-garis p-4 ${s.tone}`}>
            <p className="text-sm font-semibold text-abu">{s.label}</p>
            <p className={`mt-1 text-2xl font-extrabold tabular-nums ${s.label === "Laba kotor" && sales.profit < 0 ? "text-sambal" : ""}`}>{s.value}</p>
            <p className="text-sm text-abu">{s.sub}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-garis bg-white p-4 text-sm">
          <p className="font-semibold text-abu">Cara terima</p>
          <p className="mt-1 tabular-nums">
            Ambil di toko: <strong>{r.services.PICKUP.bottles} botol</strong> ({r.services.PICKUP.orders} pesanan)
          </p>
          <p className="tabular-nums">
            Diantar: <strong>{r.services.DELIVERY.bottles} botol</strong> ({r.services.DELIVERY.orders} pesanan)
          </p>
        </div>
        <div className="rounded-2xl border border-garis bg-white p-4 text-sm">
          <p className="font-semibold text-abu">Produksi</p>
          <p className="mt-1 tabular-nums">
            <strong>{r.produced.bottles} botol</strong> dibuat, biaya bahan {formatRupiah(r.produced.cost)}
          </p>
        </div>
      </div>
      <h3 className="mt-6 font-bold">Uang masuk</h3>
      <div className="mt-2">
        <PaymentSummaryCards summary={r.payments} />
      </div>
    </>
  );
}

function DailyTable({ r }: { r: PeriodReport }) {
  const max = Math.max(1, ...r.days.map((d) => d.bottles));
  const days = [...r.days].reverse();
  return (
    <>
      <h3 className="mt-6 font-bold">Botol terjual per hari</h3>
      <div className="mt-2 rounded-2xl border border-garis bg-white p-4">
        <div className="flex h-32 items-end gap-[3px]" role="img" aria-label="Grafik botol terjual per hari selama 30 hari">
          {r.days.map((d) => (
            <div key={d.date} title={`${formatDate(d.date, true)}: ${d.bottles} botol`} className="flex-1 rounded-t bg-daun" style={{ height: `${(d.bottles / max) * 100}%`, minHeight: d.bottles ? 3 : 1, opacity: d.bottles ? 1 : 0.25 }} />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-abu">
          <span>{formatDate(r.startDate, true)}</span>
          <span>{formatDate(r.endDate, true)}</span>
        </div>
      </div>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-garis bg-white">
        <table className="w-full min-w-[30rem] text-left text-sm">
          <thead className="text-abu">
            <tr>
              <th className="px-4 py-2 font-semibold">Tanggal</th>
              <th className="py-2 text-right font-semibold">Botol</th>
              <th className="py-2 text-right font-semibold">Pendapatan</th>
              <th className="px-4 py-2 text-right font-semibold">Laba kotor</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {days.map((d) => (
              <tr key={d.date} className={`border-t border-garis ${d.bottles ? "" : "text-abu"}`}>
                <td className="px-4 py-2">
                  <Link href={`/toko/laporan?jenis=harian&tanggal=${d.date}`} className="hover:underline">
                    {formatDate(d.date, true)}
                  </Link>
                </td>
                <td className="py-2 text-right">{d.bottles}</td>
                <td className="py-2 text-right">{formatRupiah(d.revenue)}</td>
                <td className="px-4 py-2 text-right">{formatRupiah(d.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
