import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { LoginForm } from "@/components/admin/login-form";
import { SteelCounter } from "@/components/admin/steel-counter";
import { Logo } from "@/components/brand/logo";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Entrada" };

export default function LoginPage() {
  return (
    <main className={styles.screen}>
      <SteelCounter className={styles.counter} />
      <div className={styles.column}>
        {/* Um Logo só: no celular ele sobe para a faixa da bancada. */}
        <div className={styles.brand}>
          <Logo />
        </div>
        <div className="md:my-auto">
          <h1 className="text-[1.75rem]/tight font-semibold tracking-[-0.02em]">
            Entrada do painel
          </h1>
          <p className="mt-1 text-pretty text-muted-foreground">
            Só para quem trabalha no restaurante.
          </p>
          <div className={styles.tape}>
            <p className="font-semibold">A entrada ainda não foi ligada</p>
            <p className="text-sm text-pretty">
              Dá para conferir os campos, mas nada é enviado nem guardado.
            </p>
          </div>
          <LoginForm />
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
