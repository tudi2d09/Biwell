import { requestDb } from "@/server/request-db";
import { UserError } from "@/server/errors";
import { confirmWhatsappOrder, getPublicOrder } from "@/server/orders";

/** Pembeli menekan "Kirim pesanan lewat WhatsApp": pesanan mulai masuk ke papan kasir. */
export async function POST(_req: Request, ctx: RouteContext<"/api/pesanan/[token]/konfirmasi-wa">) {
  const { token } = await ctx.params;
  const db = await requestDb();
  try {
    await confirmWhatsappOrder(db, token);
  } catch (err) {
    if (err instanceof UserError) return Response.json({ error: err.message }, { status: 404 });
    throw err;
  }
  return Response.json(await getPublicOrder(db, token), { headers: { "Cache-Control": "no-store" } });
}
