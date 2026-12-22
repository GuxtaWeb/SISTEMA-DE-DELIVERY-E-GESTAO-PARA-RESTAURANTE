import type { ScenePalette } from "@/lib/scenes/scenes";
import { sceneStyle } from "@/lib/scenes/scene-style";
import styles from "./scene-backdrop.module.css";

export type SceneLayer = { key: string; palette: ScenePalette };

type Props = { layers: SceneLayer[]; activeKey: string };

/**
 * Fundo da cena. Cada paleta tem sua camada pronta e a troca mexe só na
 * opacidade, que a placa de vídeo resolve sem repintar os gradientes.
 */
export function SceneBackdrop({ layers, activeKey }: Props) {
  return (
    <div aria-hidden="true" className={styles.backdrop}>
      {layers.map(({ key, palette }) => (
        <div
          key={key}
          className={styles.layer}
          data-active={key === activeKey || undefined}
          style={sceneStyle(palette)}
        >
          <div className={styles.wall} />
          <div className={styles.floor} />
        </div>
      ))}
    </div>
  );
}
