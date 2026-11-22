import { notFound } from "next/navigation";
import { MenuForm } from "@/components/warung/MenuForm";
import { DeleteMenuButton } from "@/components/warung/DeleteMenuButton";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listIngredients } from "@/server/ingredients";
import { getMenuForAdmin } from "@/server/menus";
import { imageUrl } from "@/server/images";
import { UserError } from "@/server/errors";

export const metadata = { title: "Ubah menu — YANBENJO" };

export default async function EditMenuPage({ params }: PageProps<"/warung/menu/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const db = await requestDb();
  const menu = await getMenuForAdmin(db, Number(id)).catch((err) => {
    if (err instanceof UserError) notFound();
    throw err;
  });
  const ingredients = await listIngredients(db);
  return (
    <div className="px-4 py-4">
      <h1 className="mb-4 text-2xl font-extrabold tracking-tight">Ubah {menu.name}</h1>
      <MenuForm
        ingredients={ingredients.map(({ id, name, unit, pricePerUnit }) => ({ id, name, unit, pricePerUnit }))}
        initial={{
          id: menu.id,
          name: menu.name,
          category: menu.category,
          description: menu.description,
          imageId: menu.imageId,
          imageUrl: imageUrl(menu.imageId),
          active: menu.active,
          marginPercent: menu.breakdown.marginPercent,
          composition: menu.breakdown.lines.map((l) => ({ ingredientId: l.ingredientId, quantity: l.quantity })),
        }}
      />
      <DeleteMenuButton id={menu.id} name={menu.name} />
    </div>
  );
}
