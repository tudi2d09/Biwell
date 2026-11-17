import { MenuForm } from "@/components/warung/MenuForm";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listIngredients } from "@/server/ingredients";

export const metadata = { title: "Tambah menu — YANBENJO" };

export default async function NewMenuPage() {
  await requireAdmin();
  const ingredients = await listIngredients(await requestDb());
  return (
    <div className="px-4 py-4">
      <h1 className="mb-4 text-2xl font-extrabold tracking-tight">Tambah menu</h1>
      <MenuForm
        ingredients={ingredients.map(({ id, name, unit, pricePerUnit, marginPercent }) => ({ id, name, unit, pricePerUnit, marginPercent }))}
      />
    </div>
  );
}
