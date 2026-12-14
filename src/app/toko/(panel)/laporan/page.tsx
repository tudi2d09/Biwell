import Link from "next/link";
import { DayChart } from "@/components/warung/DayChart";
import { PaymentSummaryCards } from "@/components/warung/PaymentSummaryCards";
import { SplitBar } from "@/components/warung/SplitBar";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { getDailyReport, getThirtyDayReport, type PeriodReport } from "@/server/reports";
import { formatDay, wibDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";
import { sizeLabel } from "@/lib/sizes";

export const metadata = { title: "Laporan — Biwell Shot" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function percent(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "0%";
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
    <div className="toko-isi">
      <h1>Laporan</h1>
      <div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-4">
        <nav aria-label="Jenis laporan" className="flex gap-2 pb-0.5">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/toko/laporan?jenis=${t.id}&tanggal=${date}`}
              aria-current={tab === t.id ? "page" : undefined}
              className="tombol tombol-garis tombol-kecil aria-[current=page]:bg-lemon"
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <form className="flex flex-wrap items-end gap-2.5">
          <input type="hidden" name="jenis" value={tab} />
          <label>
            <span className="font-semibold">{tab === "harian" ? "Tanggal" : "Sampai tanggal"}</span>
            <input type="date" name="tanggal" defaultValue={date} key={date} className="isian" />
          </label>
          <button className="tombol tombol-jeruk">Tampilkan</button>
        </form>
      </div>

      <section aria-labelledby="judul-laporan" className="mt-8">
        <h2 id="judul-laporan" className="mb-4">
          {tab === "harian" ? formatDay(date) : `${formatDay(report.startDate)} sampai ${formatDay(report.endDate)}`}
        </h2>
        <Summary r={report} />
        {tab === "30hari" && <DailyTable r={report} />}
      </section>
    </div>
  );
}

function Summary({ r }: { r: PeriodReport }) {
  const { sales, services } = r;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="panel panel-isi">
        <h3 className="font-semibold">Pendapatan</h3>
        <p className="mt-1 font-tajam text-[min(4.5rem,12.5vw)] font-bold leading-none tabular-nums tracking-tight lg:text-7xl">{formatRupiah(sales.revenue)}</p>
        <p className="mt-2 text-kulit-muda">
          {sales.bottles} botol dari {r.orders} pesanan
          {sales.bottles > 0 && `, rata-rata ${formatRupiah(Math.round(sales.revenue / sales.bottles))} per botol`}
        </p>
        {sales.profit > 0 && (
          <div className="mt-6">
            <SplitBar parts={[sales.cost, sales.profit]} />
          </div>
        )}
        <dl className="mt-3 grid grid-cols-2 gap-4">
          <div>
            <dt className="font-semibold">
              <span aria-hidden className="kunci bg-grafik-tua" />
              HPP terjual
            </dt>
            <dd className="text-xl font-semibold tabular-nums tracking-tight">{formatRupiah(sales.cost)}</dd>
            <dd className="text-[0.9375rem] text-kulit-muda">Biaya bahan botol yang laku</dd>
          </div>
          <div>
            <dt className="font-semibold">
              <span aria-hidden className="kunci bg-grafik" />
              Laba kotor
            </dt>
            <dd className={`text-xl font-semibold tabular-nums tracking-tight ${sales.profit < 0 ? "text-sambal" : ""}`}>{formatRupiah(sales.profit)}</dd>
            <dd className="text-[0.9375rem] text-kulit-muda">Margin {percent(sales.profit, sales.revenue)}</dd>
          </div>
        </dl>
      </div>

      <div className="panel panel-isi">
        <h3 className="font-semibold">Uang masuk</h3>
        <div className="mt-1">
          <PaymentSummaryCards summary={r.payments} />
        </div>
      </div>

      {r.sizes.length > 0 && (
        <table className="w-full text-left lg:col-span-2">
          <caption className="pb-2 text-left font-semibold">Penjualan per ukuran</caption>
          <thead className="text-[0.9375rem]">
            <tr>
              <th className="py-2 pr-2 font-semibold">Ukuran</th>
              <th className="py-2 text-right font-semibold">Botol</th>
              <th className="py-2 pl-2 text-right font-semibold">Pendapatan</th>
              <th className="py-2 pl-2 text-right font-semibold">Laba kotor</th>
            </tr>
          </thead>
          <tbody className="tabular-nums max-sm:text-[0.9375rem]">
            {r.sizes.map((x) => (
              <tr key={x.menuId} className="border-t border-kulit/12">
                <td className="py-2.5 pr-2 font-semibold">{x.sizeMl ? sizeLabel(x.sizeMl) : "Lainnya"}</td>
                <td className="text-right">{x.bottles}</td>
                <td className="pl-2 text-right">{formatRupiah(x.revenue)}</td>
                <td className={`pl-2 text-right ${x.profit < 0 ? "text-sambal" : ""}`}>{formatRupiah(x.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <dl className="grid gap-x-10 gap-y-3 px-1 tabular-nums sm:grid-cols-3 lg:col-span-2">
        {[
          { label: "Ambil di toko", value: `${services.PICKUP.bottles} botol`, sub: `${services.PICKUP.orders} pesanan` },
          { label: "Diantar", value: `${services.DELIVERY.bottles} botol`, sub: `${services.DELIVERY.orders} pesanan` },
          { label: "Diproduksi", value: `${r.produced.bottles} botol`, sub: `Biaya bahan ${formatRupiah(r.produced.cost)}` },
        ].map((x) => (
          <div key={x.label} className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-kulit/12 pt-3 sm:block">
            <dt className="font-semibold">{x.label}</dt>
            <dd className="text-xl font-semibold">{x.value}</dd>
            <dd className="basis-full text-[0.9375rem] text-kulit-muda">{x.sub}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function DailyTable({ r }: { r: PeriodReport }) {
  const days = [...r.days].reverse();
  return (
    <>
      <section aria-labelledby="judul-grafik" className="panel panel-isi mt-8">
        <h2 id="judul-grafik" className="mb-1">
          Botol terjual per hari
        </h2>
        {r.sales.bottles > 0 ? (
          <DayChart days={r.days.map(({ date, bottles, revenue }) => ({ date, bottles, revenue }))} />
        ) : (
          <p className="text-kulit-muda">Belum ada penjualan dalam 30 hari ini.</p>
        )}
      </section>
      <table className="mt-8 w-full text-left">
        <caption className="sr-only">Penjualan per hari, dari yang terbaru</caption>
        <thead className="text-[0.9375rem]">
          <tr>
            <th className="py-2 pr-2 font-semibold">Tanggal</th>
            <th className="py-2 text-right font-semibold">Botol</th>
            <th className="py-2 pl-2 text-right font-semibold">Pendapatan</th>
            <th className="py-2 pl-2 text-right font-semibold">Laba kotor</th>
          </tr>
        </thead>
        <tbody className="tabular-nums max-sm:text-[0.9375rem]">
          {days.map((d) => (
            <tr key={d.date} className={`border-t border-kulit/12 ${d.bottles ? "" : "text-kulit-muda"}`}>
              <td className="pr-2">
                <Link href={`/toko/laporan?jenis=harian&tanggal=${d.date}`} className="tautan flex min-h-11 items-center whitespace-nowrap">
                  {formatDay(d.date, "pendek")}
                </Link>
              </td>
              <td className="text-right">{d.bottles}</td>
              <td className="pl-2 text-right">{formatRupiah(d.revenue)}</td>
              <td className="pl-2 text-right">{formatRupiah(d.profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
