import { requestDb } from "@/server/request-db";
import { getImage } from "@/server/images";

export async function GET(_req: Request, ctx: RouteContext<"/api/gambar/[id]">) {
  const { id } = await ctx.params;
  const img = await getImage(await requestDb(), id);
  if (!img) return new Response("Gambar tidak ditemukan", { status: 404 });
  return new Response(Buffer.from(img.data), {
    headers: {
      "Content-Type": img.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
