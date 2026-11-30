import { IngredientManager } from "@/components/warung/IngredientManager";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listIngredients } from "@/server/ingredients";

export const metadata = { title: "Bahan — Biwell Shot" };

export default async function StockPage() {
  await requireAdmin();
  const rows = await listIngredients(await requestDb());
  return <IngredientManager rows={rows} />;
}
