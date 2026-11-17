import { requestDb } from "@/server/request-db";
import { getPublicOrder } from "@/server/orders";

export async function GET(_req: Request, ctx: RouteContext<"/api/pesanan/[token]">) {
  const { token } = await ctx.params;
  const order = await getPublicOrder(await requestDb(), token);
  if (!order) return Response.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  return Response.json(order, { headers: { "Cache-Control": "no-store" } });
}
