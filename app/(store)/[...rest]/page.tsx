import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Página não encontrada" };

/**
 * Recebe os endereços que não existem. Com dois layouts raiz, o Next.js não
 * tem como escolher um 404 sozinho. Ver docs/decisoes.md, item 15.
 */
export default function UnknownPage() {
  notFound();
}
