import type { CSSProperties } from "react";
import { minQuantity, quantityOf, type Cart } from "@/lib/cart";
import { formatRupiah } from "@/lib/money";
import { bottleImage, bottleScale, sizeLabel } from "@/lib/sizes";
import type { PublicProduct } from "@/server/product";
import { MinusIcon, PlusIcon } from "./icons";

const QUICK = [1, 3, 5, 7, 10];

type SizeProps = {
  products: PublicProduct[];
  cart: Cart;
  onPick: (id: number) => void;
  /** Ukuran yang stoknya habis tidak bisa dipilih (pembeli). Kasir tetap bisa. */
  lockSoldOut?: boolean;
};

/** Pilihan ukuran botol. Angka di sudut menunjukkan jumlah yang sudah masuk pesanan. */
export function SizePicker({ products, cart, onPick, lockSoldOut = false }: SizeProps) {
  return (
    <fieldset className="ukuran" style={{ "--banyak": products.length } as CSSProperties}>
      <legend className="sr-only">Ukuran botol</legend>
      {products.map((p) => {
        const soldOut = lockSoldOut && !p.available;
        const n = quantityOf(cart, p.id);
        return (
          <label key={p.id}>
            <input type="radio" name="ukuran" value={p.id} checked={cart.activeId === p.id} disabled={soldOut} onChange={() => onPick(p.id)} className="sr-only" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bottleImage(p.sizeMl, !soldOut)} alt="" width={373} height={820} style={{ height: 64 * bottleScale(p.sizeMl) }} />
            <span className="min-w-0 leading-tight">
              <span className="block whitespace-nowrap font-semibold">{sizeLabel(p.sizeMl)}</span>
              <span className="block whitespace-nowrap text-[0.9375rem] tabular-nums text-kulit-muda">{soldOut ? "Habis" : formatRupiah(p.price)}</span>
            </span>
            {n > 0 && (
              <span className="ukuran-jumlah">
                {n}
                <span className="sr-only"> botol dipesan</span>
              </span>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}

type StepperProps = {
  cart: Cart;
  max: number;
  onChange: (quantity: number) => void;
  /** Ukuran yang sedang diatur, untuk pembaca layar. */
  label: string;
  minusClass: string;
  /** Keterangan di bawah angka. */
  children?: React.ReactNode;
};

/** Pengatur jumlah botol untuk ukuran yang sedang dipilih. */
export function QuantityStepper({ cart, max, onChange, label, minusClass, children }: StepperProps) {
  const qty = quantityOf(cart, cart.activeId);
  const min = minQuantity(cart);
  return (
    <>
      <div className="flex items-center justify-center gap-5">
        <button type="button" aria-label={`Kurangi satu botol ${label}`} disabled={qty <= min} onClick={() => onChange(qty - 1)} className={`tombol ${minusClass} h-16 w-16 !p-0`}>
          <MinusIcon />
        </button>
        <input
          aria-label={`Jumlah botol ${label}`}
          inputMode="numeric"
          autoComplete="off"
          value={qty}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")))}
          className="h-16 w-24 rounded-2xl bg-transparent text-center font-tajam text-6xl font-bold tabular-nums tracking-tight"
        />
        <button type="button" aria-label={`Tambah satu botol ${label}`} disabled={qty >= max} onClick={() => onChange(qty + 1)} className="tombol tombol-jeruk h-16 w-16 !p-0">
          <PlusIcon />
        </button>
      </div>
      {children}
      {max >= 3 && (
        <div className="mt-4 flex justify-center gap-2">
          {QUICK.filter((n) => n <= max).map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n} botol ${label}`}
              aria-pressed={qty === n}
              onClick={() => onChange(n)}
              className="h-11 min-w-13 rounded-full px-3 font-semibold tabular-nums ring-1 ring-kulit/20 transition-colors duration-200 aria-pressed:bg-lemon aria-pressed:ring-jeruk-tua/40"
            >
              {n}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
