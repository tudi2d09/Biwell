ALTER TABLE "menus" ADD COLUMN "size_ml" integer;--> statement-breakpoint
-- Produk pertama (yang sudah dijual) adalah botol 100 ml; pesanan, stok, dan resepnya tetap menempel.
-- Baris lain hanya duplikat kosong yang terbuat saat aplikasi pertama dibuka, dipakai untuk 60 ml lalu 250 ml.
UPDATE "menus" SET "size_ml" = CASE u.n WHEN 1 THEN 100 WHEN 2 THEN 60 WHEN 3 THEN 250 END,
  "name" = CASE u.n WHEN 1 THEN replace("menus"."name", '65 ml', '100 ml') WHEN 2 THEN 'Biwell Ginger Shot 60 ml' ELSE 'Biwell Ginger Shot 250 ml' END
FROM (SELECT "id", row_number() OVER (ORDER BY "id") AS n FROM "menus") AS u
WHERE u."id" = "menus"."id";--> statement-breakpoint
ALTER TABLE "menus" ALTER COLUMN "size_ml" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "menus" ADD CONSTRAINT "menus_size_ml_unique" UNIQUE("size_ml");
