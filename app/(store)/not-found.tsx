import type { Metadata } from "next";
import Link from "next/link";
import { StageMessage } from "@/components/store/stage-message";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main>
      <StageMessage
        scene="mare"
        title={["Não achamos", "esta página"]}
        text="O endereço pode ter mudado ou o link chegou incompleto."
        action={
          <Link
            href="/"
            className={buttonVariants({ variant: "scene", size: "lg" })}
          >
            Voltar ao início
          </Link>
        }
      />
    </main>
  );
}
