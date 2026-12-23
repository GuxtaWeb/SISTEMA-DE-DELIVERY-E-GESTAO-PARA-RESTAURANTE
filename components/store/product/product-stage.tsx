import Image from "next/image";
import { ViewTransition, type CSSProperties } from "react";
import { CopperPot } from "@/components/brand/copper-pot";
import { Stage } from "@/components/store/stage";
import { dishName } from "@/lib/catalog/dish-name";
import { scenes } from "@/lib/scenes/scenes";
import type { Product } from "@/types/catalog";
import styles from "./product-stage.module.css";

/** O prato em cena, com o nome e a descrição embaixo. */
export function ProductStage({ product }: { product: Product }) {
  const { slug, name, description, sceneId, image, isAvailable } = product;
  const ratio = image ? image.width / image.height : 640 / 430;

  return (
    <Stage
      layers={[{ key: sceneId, palette: scenes[sceneId].palette }]}
      className="h-full"
      scenery={
        <div data-off={!isAvailable || undefined} className={styles.scenery}>
          <div data-dish className={styles.dish}>
            <ViewTransition
              name={dishName(slug)}
              share="morph"
              default="none"
            >
              <div
                className={styles.plate}
                style={{ "--ratio": ratio } as CSSProperties}
              >
                {image ? (
                  <Image
                    {...image}
                    alt={name}
                    sizes="(width >= 64rem) 640px, 86vw"
                    preload
                    className={styles.image}
                  />
                ) : (
                  <CopperPot className={styles.image} />
                )}
              </div>
            </ViewTransition>
          </div>
          <div data-toss aria-hidden="true" className={styles.toss} />
        </div>
      }
    >
      <h1 className="mt-5 max-w-[14ch] font-display text-[clamp(1.9rem,8.2vw,2.6rem)]/[1.05] tracking-[-0.012em] text-balance lg:mt-7 lg:text-[clamp(2.4rem,4vw,4rem)]/[1.04]">
        {name}
      </h1>
      <p className="mt-2 mb-3 max-w-[38ch] text-pretty text-scene-muted lg:mt-3 lg:mb-4 lg:text-lg/snug">
        {description}
      </p>
    </Stage>
  );
}
