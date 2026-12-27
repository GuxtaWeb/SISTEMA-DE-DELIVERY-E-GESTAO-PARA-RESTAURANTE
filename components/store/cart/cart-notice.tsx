import Link from "next/link";
import type { ReactNode } from "react";
import { CopperPot } from "@/components/brand/copper-pot";
import { Button, buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { NO_MENU } from "@/components/store/menu/menu-topics";
import { useStoreNav } from "@/components/store/store-nav-context";
import type { CartView } from "@/hooks/use-cart";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";

type Props = {
  status: Exclude<CartView["status"], "ready">;
  retry: () => void;
  onLeave?: () => void;
};

/** O carrinho sem itens para mostrar: vazio, chegando ou com falha. */
export function CartNotice({ status, retry, onLeave }: Props) {
  const { hasMenu } = useStoreNav();
  if (status === "loading") return <CartSkeleton />;

  return status === "empty" ? (
    <PotNotice
      title="Seu carrinho está vazio"
      text={hasMenu ? "Escolha um prato e ele aparece aqui." : NO_MENU}
    >
      {hasMenu && (
        <Link
          href="/cardapio"
          onClick={onLeave}
          className={buttonVariants({ size: "lg", className: wrap.button })}
        >
          Ver o cardápio
        </Link>
      )}
    </PotNotice>
  ) : (
    <PotNotice
      title="Não deu para buscar os preços"
      text="Seus itens continuam guardados. Confira a internet e tente de novo."
    >
      <Button size="lg" className={wrap.button} onClick={retry}>
        Tentar de novo
      </Button>
    </PotNotice>
  );
}

/** O tacho com um recado, no lugar do que não há para mostrar. */
export function PotNotice({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="m-auto grid max-w-sm grid-cols-[minmax(0,1fr)] justify-items-center px-[min(1.5rem,7.5vw)] py-10 text-center wrap-anywhere">
      <div
        style={sceneStyle(scenes.brasa.palette)}
        className="mb-6 grid aspect-square w-52 max-w-full place-items-center rounded-full bg-radial from-scene-glow to-scene-backdrop to-75%"
      >
        <CopperPot className="mt-6 w-[84%]" />
      </div>
      <p className="font-display text-2xl/tight text-balance max-[19rem]:text-[10vw]/tight">
        {title}
      </p>
      <p className="mt-2 mb-6 text-muted-foreground last:mb-0">{text}</p>
      {children}
    </div>
  );
}

function CartSkeleton() {
  return (
    <div>
      <p role="status" className="sr-only">
        Carregando o carrinho
      </p>
      {[1, 2, 3].map((row) => (
        <div
          key={row}
          className="grid animate-pulse grid-cols-[4.75rem_1fr] gap-x-4 py-6"
        >
          <div className="aspect-square rounded-[1.15rem] bg-muted" />
          <div className="space-y-3 pt-1">
            <div className="h-4 w-3/4 rounded bg-muted" />
            <div className="h-4 w-1/2 rounded bg-muted" />
            <div className="ml-auto h-10 w-28 rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
