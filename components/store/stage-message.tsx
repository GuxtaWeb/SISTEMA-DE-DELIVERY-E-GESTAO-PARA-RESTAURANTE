import type { ReactNode } from "react";
import { scenes, type SceneId } from "@/lib/scenes/scenes";
import { StoreHeader } from "./header/store-header";
import { SceneTitle } from "./scene-title";
import { Stage } from "./stage";

type Props = {
  scene: SceneId;
  title: string[];
  text: string;
  /** O próximo passo de quem chegou aqui, quando há um. */
  action?: ReactNode;
};

/** Aviso em palco cheio: endereço errado, falha ou loja ainda sem banner. */
export function StageMessage({ scene, title, text, action }: Props) {
  return (
    <Stage
      layers={[{ key: scene, palette: scenes[scene].palette }]}
      header={<StoreHeader />}
    >
      <SceneTitle lines={title} />
      <p className="mb-6 last:mb-0 max-w-[34ch] text-base/snug text-balance text-scene-muted sm:max-w-none sm:text-lg/snug">
        {text}
      </p>
      {action}
    </Stage>
  );
}
