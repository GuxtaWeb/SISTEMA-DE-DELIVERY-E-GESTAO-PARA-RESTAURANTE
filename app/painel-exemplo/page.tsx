import { notFound } from "next/navigation";
import { brand } from "@/config/brand";
import { Example } from "./_components/example";

/** Pedidos de exemplo para ver o painel sem banco. Não existe no site publicado. */
export default function ExamplePage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return <Example brand={{ ...brand, logo: null }} />;
}
