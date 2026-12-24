import { redirect } from "next/navigation";
import { requireAdmin } from "@/services/auth";

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function PanelPage() {
  await requireAdmin();
  redirect("/admin/dashboard");
}
