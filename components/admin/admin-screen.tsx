import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import type { Brand } from "@/types/restaurant";
import styles from "./admin-screen.module.css";
import { SteelCounter } from "./steel-counter";

/** A moldura das telas do painel: bancada, marca, título e a volta à loja. */
export function AdminScreen({
  brand,
  title,
  children,
}: {
  brand: Brand;
  title: string;
  children: ReactNode;
}) {
  return (
    <main className={styles.screen}>
      <SteelCounter className={styles.counter} />
      <div className={styles.column}>
        {/* Um Logo só: no celular ele sobe para a faixa da bancada. */}
        <div
          className={`${styles.brand} [--logo-room:calc(100vw-6.5rem)] md:[--logo-room:15rem]`}
        >
          <Logo brand={brand} fits={10} />
        </div>
        <div className="md:my-auto">
          <h1 className="text-[1.75rem]/tight font-semibold tracking-[-0.02em]">
            {title}
          </h1>
          {children}
        </div>
        <footer className={styles.footer}>
          {/* Outra raiz recarrega tudo: baixar a loja antes seria à toa. */}
          <Link
            href="/"
            prefetch={false}
            className="inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} />
            Ir para a loja
          </Link>
        </footer>
      </div>
    </main>
  );
}
