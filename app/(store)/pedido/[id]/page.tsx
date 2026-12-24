import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StoreHeader } from "@/components/store/header/store-header";
import { LiveOrder } from "@/components/store/order/live-order";
import { OrderSkeleton } from "@/components/store/order/order-skeleton";
import { SiteFooter } from "@/components/store/site-footer";
import { getCatalog } from "@/services/catalog";
import { getRestaurant } from "@/services/restaurant";
import { readOrder } from "./read-order";

/** O código do link é o que protege o pedido: ele não vai a lugar nenhum. */
export const metadata: Metadata = {
  title: "Seu pedido",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = Pick<PageProps<"/pedido/[id]">, "params">;

export default async function OrderPage({ params }: Props) {
  const [{ categories }, restaurant] = await Promise.all([
    getCatalog(),
    getRestaurant(),
  ]);

  return (
    <>
      <main>
        <Suspense fallback={<OrderSkeleton header={<StoreHeader />} />}>
          <Order params={params} />
        </Suspense>
      </main>
      <SiteFooter restaurant={restaurant} categories={categories} />
    </>
  );
}

async function Order({ params }: Props) {
  const [{ id }, { phone, whatsapp, operation }] = await Promise.all([
    params,
    getRestaurant(),
  ]);
  const order = await readOrder(id);
  if (!order) notFound();
  await io();

  return (
    <LiveOrder
      key={id}
      token={id}
      order={order}
      phone={phone}
      whatsapp={whatsapp}
      timeZone={operation.timeZone}
      now={new Date().getTime()}
      header={<StoreHeader />}
    />
  );
}
