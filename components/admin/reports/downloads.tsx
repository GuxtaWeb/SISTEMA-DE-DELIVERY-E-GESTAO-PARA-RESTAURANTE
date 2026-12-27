import { Download } from "lucide-react";
import Link from "next/link";
import { cardStyle } from "@/components/admin/dashboard/figure-card";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { rangeText } from "@/lib/panel/finance-text";
import type { FinanceView } from "@/lib/panel/finance-view";
import {
  exportHref,
  financeBackHref,
  type ReportFile,
} from "@/lib/panel/reports";

const labels: Record<ReportFile, string> = {
  vendas: "Baixar vendas",
  despesas: "Baixar despesas",
  resumo: "Baixar resumo",
};

/** Os três arquivos do período inteiro, e não só da página na tela. */
export function Downloads({ view }: { view: FinanceView }) {
  const { comparison } = view;
  const files: ReportFile[] = ["vendas", "despesas"];
  if (comparison && !comparison.error) files.push("resumo");

  return (
    <section
      aria-labelledby="arquivos"
      className={`${cardStyle} flex flex-col gap-2`}
    >
      <h3 id="arquivos" className="font-semibold">
        Arquivos para o Excel
      </h3>
      <p className="text-sm text-muted-foreground">
        Cada arquivo traz o período inteiro.
      </p>
      <ul className="flex flex-wrap gap-2">
        {files.map((file) => (
          <li key={file} className="max-w-full">
            {/*
             * Link comum: `Link` buscaria o arquivo antes da hora. Sem
             * `download`: com a sessão vencida, ele salvaria a tela de entrada.
             */}
            <a
              href={exportHref(view, file)}
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: wrap.button,
              })}
            >
              <Download strokeWidth={1.75} aria-hidden="true" />
              {labels[file]}
            </a>
          </li>
        ))}
      </ul>
      {comparison && (
        <p className="text-sm">
          {comparison.error
            ? `O resumo depende das datas da comparação. ${comparison.error}`
            : `O resumo compara com ${rangeText(comparison)}.`}{" "}
          <Link
            href={financeBackHref(view)}
            className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-2"
          >
            Mudar a comparação no Financeiro
          </Link>
        </p>
      )}
    </section>
  );
}
