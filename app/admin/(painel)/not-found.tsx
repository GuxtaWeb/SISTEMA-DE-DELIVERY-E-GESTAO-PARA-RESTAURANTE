import type { Metadata } from "next";
import Link from "next/link";
import { AdminScreen } from "@/components/admin/admin-screen";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function PanelNotFound() {
  return (
    <AdminScreen title="Não achamos esta página">
      <p className="mt-1 text-pretty text-muted-foreground">
        O endereço pode ter mudado ou chegou incompleto.
      </p>
      <Link
        href="/admin"
        className={buttonVariants({ size: "lg", className: "mt-5 w-full" })}
      >
        Voltar ao painel
      </Link>
    </AdminScreen>
  );
}
