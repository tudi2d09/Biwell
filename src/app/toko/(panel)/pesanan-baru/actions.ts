"use server";

import { getDb } from "@/db/client";
import type { OrderFormState } from "@/components/OrderForm";
import { receiptUrl } from "@/components/warung/print";
import { requireAdmin } from "@/server/auth";
import { UserError } from "@/server/errors";
import { parseOrderForm } from "@/server/order-form";
import { createOrder, getOrderForAdmin, markOrderPaid } from "@/server/orders";
import { getSettings } from "@/server/settings";

export async function submitManualOrder(_prev: OrderFormState, fd: FormData): Promise<OrderFormState> {
  try {
    await requireAdmin();
    const db = await getDb();
    const markPaid = fd.get("markPaid") === "on";
    const cashRaw = String(fd.get("cashReceived") ?? "").replace(/\D/g, "");
    const parsed = parseOrderForm(fd);
    const created = await createOrder(db, { ...parsed, customerName: parsed.customerName.trim() || "Pembeli", source: "KASIR" });
    let warnings: string[] = [];
    if (markPaid) {
      try {
        warnings = (await markOrderPaid(db, created.id, { cashReceived: cashRaw ? Number(cashRaw) : null })).warnings;
      } catch (err) {
        if (err instanceof UserError) {
          return { error: `Pesanan ${created.number} tersimpan tetapi belum lunas: ${err.message}. Tandai lunas dari halaman Pesanan.`, resetKey: Date.now() };
        }
        throw err;
      }
    }
    const s = await getSettings(db);
    const order = await getOrderForAdmin(db, created.id);
    const success = [`Pesanan ${created.number} atas nama ${order.customerName} tersimpan${markPaid ? " dan lunas" : ""}.`, ...warnings].join(" ");
    return {
      success,
      resetKey: Date.now(),
      printUrl: receiptUrl(order, { shopName: s.shopName, paperWidth: s.paperWidth === 80 ? 80 : 58 }),
      // Dicetak otomatis bila lunas + cetak otomatis Lunas aktif; atau bila "cetak saat masuk" nyala di perangkat ini.
      printOnLunas: markPaid && s.autoPrint,
    };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Pesanan gagal disimpan. Coba lagi." };
  }
}
