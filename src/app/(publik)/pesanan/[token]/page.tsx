import { Suspense } from "react";
import { notFound } from "next/navigation";
import { OrderStatusLive } from "@/components/OrderStatusLive";
import { LoadingBottle } from "@/components/pembeli/LoadingBottle";
import { requestDb } from "@/server/request-db";
import { getPublicOrder } from "@/server/orders";

async function OrderLoader({ params }: { params: PageProps<"/pesanan/[token]">["params"] }) {
  const { token } = await params;
  const order = await getPublicOrder(await requestDb(), token);
  if (!order) notFound();
  return <OrderStatusLive token={token} initial={JSON.parse(JSON.stringify(order))} />;
}

export default function OrderPage(props: PageProps<"/pesanan/[token]">) {
  return (
    <Suspense fallback={<LoadingBottle label="Membuka pesanan…" />}>
      <OrderLoader params={props.params} />
    </Suspense>
  );
}
