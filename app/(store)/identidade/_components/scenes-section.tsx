import { Check } from "lucide-react";
import { SceneTitle } from "@/components/store/scene-title";
import { Stage } from "@/components/store/stage";
import { checkLegibility } from "@/lib/scenes/legibility";
import { sceneIds, scenes, type SceneId } from "@/lib/scenes/scenes";
import { BoardSection } from "./board-section";

const decimal = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function ScenesSection() {
  return (
    <BoardSection
      title="Cenas"
      text="O dono escolhe uma cena por categoria ou por slide, em uma lista. Os números são o contraste de cada texto: abaixo do mínimo, o teste automático barra a cena."
    >
      <ul className="grid gap-x-4 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
        {sceneIds.map((id) => (
          <SceneCard key={id} id={id} />
        ))}
      </ul>
    </BoardSection>
  );
}

function SceneCard({ id }: { id: SceneId }) {
  const { name, goodFor, palette } = scenes[id];

  return (
    <li>
      <Stage
        layers={[{ key: id, palette }]}
        className="h-[27rem] min-h-0 rounded-2xl"
      >
        <SceneTitle as="p" lines={[name]} />
        <p className="text-sm text-scene-muted">{goodFor}</p>
      </Stage>
      <dl className="mt-3 text-sm">
        {checkLegibility(palette).map(({ pair, ratio, minimum }) => (
          <div
            key={pair}
            className="flex items-center justify-between gap-3 border-b py-1.5"
          >
            <dt className="text-muted-foreground">{pair}</dt>
            <dd className="flex items-center gap-2 tabular-nums">
              {decimal.format(ratio)}
              <span className="text-muted-foreground">
                mín. {decimal.format(minimum)}
              </span>
              <Check aria-hidden="true" className="size-4" strokeWidth={2} />
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
