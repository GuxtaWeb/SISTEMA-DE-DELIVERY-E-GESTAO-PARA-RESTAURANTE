import type { ComponentProps, CSSProperties, ReactNode } from "react";
import {
  SceneBackdrop,
  type SceneLayer,
} from "@/components/animations/scene-backdrop";
import { Steam } from "@/components/animations/steam";
import { CopperPot } from "@/components/brand/copper-pot";
import { sceneStyle } from "@/lib/scenes/scene-style";
import styles from "./stage.module.css";

type Props = ComponentProps<"section"> & {
  /** Cenas que podem aparecer neste palco. */
  layers: SceneLayer[];
  /** Cena acesa. Sem ela, vale a primeira. */
  activeKey?: string;
  header?: ReactNode;
  /** O que está em cena. Sem nada, é o tacho no fogo. */
  scenery?: ReactNode;
  children: ReactNode;
};

/** Palco da loja: cena ao fundo, prato no centro e texto embaixo. */
export function Stage({
  layers,
  activeKey = layers[0].key,
  header,
  scenery = <PotOnFire />,
  children,
  className = "h-svh min-h-144",
  style,
  ...props
}: Props) {
  const activeIndex = layers.findIndex((layer) => layer.key === activeKey);

  return (
    <section
      className={`${styles.stage} ${className}`}
      style={
        {
          ...sceneStyle(layers[activeIndex].palette),
          // Meia volta da colher por cena, no sentido da troca.
          "--stir": `${activeIndex / 2}turn`,
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      <SceneBackdrop layers={layers} activeKey={activeKey} />
      <div className={styles.wall}>{scenery}</div>
      {header && <div className={styles.header}>{header}</div>}
      <div className={styles.copy}>{children}</div>
    </section>
  );
}

function PotOnFire() {
  return (
    <div className={styles.pot}>
      <CopperPot className="size-full" />
      <Steam className={styles.steam} />
    </div>
  );
}
