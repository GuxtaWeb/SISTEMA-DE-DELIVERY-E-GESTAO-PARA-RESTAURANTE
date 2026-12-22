import Image from "next/image";
import type { ReactNode } from "react";
import { CopperPot } from "@/components/brand/copper-pot";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { Product } from "@/types/catalog";
import styles from "./dish-frame.module.css";

type Props = {
  product: Pick<Product, "image" | "sceneId" | "isAvailable">;
  /** Largura da imagem na tela, para o navegador baixar o tamanho certo. */
  sizes: string;
  className?: string;
  isUrgent?: boolean;
  children?: ReactNode;
};

/** O prato sobre a cor da cena dele. Sem foto, entra o tacho ilustrado. */
export function DishFrame({
  product: { image, sceneId, isAvailable },
  sizes,
  className = "",
  isUrgent = false,
  children,
}: Props) {
  return (
    <div
      data-off={!isAvailable || undefined}
      className={`${styles.frame} ${className}`}
      style={sceneStyle(scenes[sceneId].palette)}
    >
      <div data-dish className={styles.dish}>
        {image ? (
          <Image
            {...image}
            alt=""
            sizes={sizes}
            loading={isUrgent ? "eager" : "lazy"}
            className={styles.image}
          />
        ) : (
          <CopperPot className={styles.image} />
        )}
      </div>
      {children}
    </div>
  );
}
