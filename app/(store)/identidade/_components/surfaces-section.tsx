import type { VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import { BoardSection } from "./board-section";

export function SurfacesSection() {
  return (
    <BoardSection
      title="Superfícies"
      text="Palco para desejar, comanda para decidir, inox para trabalhar. Loja e painel são lugares diferentes de propósito."
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <div
          className="flex min-h-80 flex-col rounded-2xl bg-scene-stage p-7 text-scene-ink"
          style={sceneStyle(scenes.couve.palette)}
        >
          <h3 className="font-display text-2xl">Palco</h3>
          <p className="mt-2 text-scene-muted">
            Banner, topo do produto, promoções. As cores vêm da cena.
          </p>
          <Samples>
            <Sample variant="scene" size="lg">
              Pedir agora
            </Sample>
          </Samples>
        </div>

        <div className="flex min-h-80 flex-col rounded-2xl border p-7">
          <h3 className="font-display text-2xl">Comanda</h3>
          <p className="mt-2 text-muted-foreground">
            Cardápio, carrinho, checkout, acompanhamento. Botões de 48 px.
          </p>
          <Samples>
            <Sample size="lg">Finalizar pedido</Sample>
            <Sample variant="outline" size="lg">
              Ver cardápio
            </Sample>
          </Samples>
        </div>

        <div
          data-theme="cozinha"
          className="flex min-h-80 flex-col rounded-2xl border bg-background p-7 text-foreground"
        >
          <h3 className="text-2xl font-semibold tracking-tight">Inox</h3>
          <p className="mt-2 text-muted-foreground">
            O painel do dono: cinza frio, acento de cobre, denso e quieto.
            Botões de 40 px.
          </p>
          <Samples>
            <Sample>Confirmar pedido</Sample>
            <Sample variant="secondary">Editar</Sample>
            <Sample variant="destructive">Cancelar</Sample>
          </Samples>
        </div>
      </div>
    </BoardSection>
  );
}

function Samples({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-wrap gap-2 pt-8">{children}</div>;
}

type SampleProps = VariantProps<typeof buttonVariants> & {
  children: ReactNode;
};

/** Amostra de botão: mostra a aparência e não finge ter uma ação. */
function Sample({ variant, size, children }: SampleProps) {
  return (
    <span
      className={buttonVariants({ variant, size, className: "cursor-default" })}
    >
      {children}
    </span>
  );
}
