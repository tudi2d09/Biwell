"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import type { OrderFormState } from "@/components/OrderForm";
import { UserError } from "@/server/errors";
import { parseOrderForm } from "@/server/order-form";
import { createOrder } from "@/server/orders";

export async function submitOrder(_prev: OrderFormState, formData: FormData): Promise<OrderFormState> {
  let token: string;
  try {
    const order = await createOrder(await getDb(), { ...parseOrderForm(formData), source: "PEMBELI" });
    token = order.publicToken;
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Pesanan gagal dikirim. Coba lagi sebentar lagi." };
  }
  redirect(`/pesanan/${token}`);
}
