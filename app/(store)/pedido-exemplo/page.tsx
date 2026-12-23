import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Example } from "./_components/example";

export const metadata: Metadata = {
  title: "Pedido de exemplo",
  robots: { index: false, follow: false },
};

/** A página do pedido sem banco. Não existe no site publicado. */
export default function ExampleOrderPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return <Example />;
}
