import { notFound } from "next/navigation";
import { requireAdmin } from "@/services/auth";

export const instant = false;

/** Endereços que não existem: quem não entrou nem fica sabendo disso. */
export default async function UnknownPanelPage() {
  await requireAdmin();
  notFound();
}
