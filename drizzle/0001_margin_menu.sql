ALTER TABLE "menus" ADD COLUMN "margin_percent" numeric(6, 2) DEFAULT 10 NOT NULL;--> statement-breakpoint
-- Isi margin menu lama agar harga jual tidak berubah: margin = (Σ biaya×(1+margin bahan) / HPP − 1) × 100.
UPDATE "menus" AS m
SET "margin_percent" = sub.pct
FROM (
  SELECT mi."menu_id",
    ROUND(((SUM(mi."quantity" * i."price_per_unit" * (1 + i."margin_percent" / 100)) / SUM(mi."quantity" * i."price_per_unit")) - 1) * 100, 2) AS pct
  FROM "menu_ingredients" mi
  JOIN "ingredients" i ON i."id" = mi."ingredient_id"
  GROUP BY mi."menu_id"
  HAVING SUM(mi."quantity" * i."price_per_unit") > 0
) AS sub
WHERE m."id" = sub."menu_id";
