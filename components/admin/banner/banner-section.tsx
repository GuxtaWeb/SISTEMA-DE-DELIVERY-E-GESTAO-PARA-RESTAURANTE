import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";

/** O resumo do banner no alto da tela de promoções. */
export function BannerSection({
  shown,
  attention,
}: {
  shown: string;
  attention: string | null;
}) {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-2 rounded-lg border bg-card p-4 text-card-foreground"
    >
      <h2 id={id} className="text-lg font-semibold text-pretty">
        Banner da página inicial
      </h2>
      <p className="text-pretty">{shown}</p>
      {attention && <p className="font-semibold text-pretty">{attention}</p>}
      <Link
        href="/admin/promocoes/banner"
        className={buttonVariants({
          variant: "outline",
          size: "lg",
          className: `${wrap.button} w-fit`,
        })}
      >
        Ver o banner
        <ArrowRight strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </section>
  );
}
