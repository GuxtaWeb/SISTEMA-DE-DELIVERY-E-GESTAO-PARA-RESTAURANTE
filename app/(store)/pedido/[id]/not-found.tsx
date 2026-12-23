import Link from "next/link";
import { StageMessage } from "@/components/store/stage-message";
import { buttonVariants } from "@/components/ui/button";

export default function OrderNotFound() {
  return (
    <main>
      <StageMessage
        scene="mare"
        title={["Não achamos", "este pedido"]}
        text="Confira se o link chegou inteiro."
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
