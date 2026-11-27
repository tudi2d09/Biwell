"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { getShopStatus, setShopOpen } from "@/server/settings";
import { getDb } from "@/db/client";
import { endSession, requireAdmin } from "@/server/auth";
import { UserError } from "@/server/errors";
import { cancelOrder, getOrderForAdmin, markOrderDone, markOrderPaid, type AdminOrder } from "@/server/orders";

export type OrderActionResult = { error?: string; warnings?: string[]; order?: AdminOrder };

async function run(fn: () => Promise<OrderActionResult>): Promise<OrderActionResult> {
  try {
    await requireAdmin();
    return await fn();
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Terjadi kesalahan. Coba lagi." };
  }
}

export async function payOrder(id: number, cashReceived: number | null): Promise<OrderActionResult> {
  return run(async () => {
    const db = await getDb();
    const { warnings } = await markOrderPaid(db, id, { cashReceived });
    return { warnings, order: await getOrderForAdmin(db, id) };
  });
}

export async function finishOrder(id: number): Promise<OrderActionResult> {
  return run(async () => {
    const db = await getDb();
    await markOrderDone(db, id);
    return { order: await getOrderForAdmin(db, id) };
  });
}

export async function cancelOrderAction(id: number): Promise<OrderActionResult> {
  return run(async () => {
    const db = await getDb();
    await cancelOrder(db, id);
    return { order: await getOrderForAdmin(db, id) };
  });
}

export async function setShopOpenAction(open: boolean): Promise<{ error?: string; isOpen?: boolean }> {
  try {
    await requireAdmin();
    const db = await getDb();
    await setShopOpen(db, open);
    refresh();
    return { isOpen: (await getShopStatus(db)).isOpen };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Gagal mengubah status warung. Coba lagi." };
  }
}

export async function logout() {
  await endSession();
  redirect("/warung/login");
}
