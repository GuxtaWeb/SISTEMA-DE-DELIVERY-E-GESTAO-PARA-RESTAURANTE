import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function PanelNotFound() {
  return (
    <AdminPage title="Não achamos esta página">
      <div className="mx-auto max-w-sm px-5 py-16 text-center">
        <p className="text-pretty text-muted-foreground">
          O endereço pode ter mudado ou chegou incompleto.
        </p>
        <Link
          href="/admin"
          className={buttonVariants({
            size: "lg",
            className: `mt-5 ${wrap.button}`,
          })}
        >
          Voltar ao painel
        </Link>
      </div>
    </AdminPage>
  );
}
