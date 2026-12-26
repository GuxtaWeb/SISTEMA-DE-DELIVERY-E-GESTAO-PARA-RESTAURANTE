import { Check } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import type { OperationMode } from "@/types/restaurant";
import type { SetupStep } from "@/lib/panel/setup";
import { cardStyle } from "./figure-card";
import { SetupTitle } from "./setup-title";

/** O que falta para abrir a loja, até alguém abri-la. */
export function SetupList({
  steps,
  text,
  mode,
}: {
  steps: SetupStep[];
  /** Como a loja está agora: pode já aparecer aberta. */
  text: string;
  mode: OperationMode;
}) {
  const id = useId();
  const next = steps.find(({ missing }) => missing);
  if (!next) {
    if (mode !== "closed") return null;
    // Vale também para quem abriu antes e fechou pelo botão.
    return (
      <section
        aria-labelledby={id}
        className={`${cardStyle} flex flex-col gap-1`}
      >
        <SetupTitle id={id}>Falta abrir a loja</SetupTitle>
        <p className="text-pretty">
          O cadastro está pronto, mas a loja está fechada e ninguém consegue
          pedir. Toque em <strong>Fechado</strong>, no alto da tela, e escolha{" "}
          <strong>Seguir os horários</strong> ou <strong>Abrir agora</strong>.
        </p>
      </section>
    );
  }
  const readyCount = steps.filter(({ missing }) => !missing).length;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <SetupTitle id={id}>O que falta para abrir a loja</SetupTitle>
      <p className="text-pretty">{text}</p>
      <p className="text-sm text-muted-foreground">
        {readyCount} de {steps.length} prontos
      </p>
      <ol className="flex flex-col gap-2">
        {steps.map(({ id, title, missing }) => (
          <li key={id} className={`${cardStyle} flex items-start gap-3`}>
            <span
              aria-hidden="true"
              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${missing ? "border-input" : "border-[#1c6b38] bg-[#1c6b38] text-white"}`}
            >
              {!missing && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="min-w-0 grow basis-48">
                <h3 className="font-semibold">{title}</h3>
                <p className="text-sm text-pretty text-muted-foreground">
                  {missing ? missing.text : "Pronto"}
                </p>
              </div>
              {missing && (
                <Link
                  href={missing.href}
                  className={buttonVariants({
                    // Um só em destaque: por onde seguir.
                    variant: id === next.id ? "default" : "outline",
                    size: "lg",
                    className: wrap.button,
                  })}
                >
                  {missing.label}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
