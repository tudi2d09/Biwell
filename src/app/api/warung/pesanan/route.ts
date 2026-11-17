import { requestDb } from "@/server/request-db";
import { requireAdmin } from "@/server/auth";
import { UserError } from "@/server/errors";
import { listOrdersForAdmin } from "@/server/orders";
import { wibDate } from "@/lib/dates";

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (err) {
    if (err instanceof UserError) return Response.json({ error: err.message }, { status: 401 });
    throw err;
  }
  const date = new URL(req.url).searchParams.get("date") ?? wibDate(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: "Tanggal tidak valid" }, { status: 400 });
  const orders = await listOrdersForAdmin(await requestDb(), { date });
  return Response.json({ orders }, { headers: { "Cache-Control": "no-store" } });
}
