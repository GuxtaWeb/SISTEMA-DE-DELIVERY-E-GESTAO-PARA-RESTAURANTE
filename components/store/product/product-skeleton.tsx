import { StoreHeader } from "@/components/store/header/store-header";
import { PaperEdge } from "@/components/store/paper-edge";
import { Stage } from "@/components/store/stage";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import styles from "./product-screen.module.css";

const { palette } = scenes.brasa;

/** Lugar da página do produto enquanto ela chega: o tacho no fogo. */
export function ProductSkeleton() {
  return (
    <div className={styles.screen} style={sceneStyle(palette)}>
      <div className={styles.header}>
        <StoreHeader />
      </div>
      <div className={styles.stand}>
        <Stage layers={[{ key: "brasa", palette }]} className="h-full">
          <p role="status" className="sr-only">
            Carregando o prato
          </p>
          <div className="mt-6 mb-3 h-10 w-56 animate-pulse rounded-lg bg-scene-ink/15" />
          <div className="mb-6 h-5 w-72 max-w-full animate-pulse rounded bg-scene-ink/10" />
        </Stage>
      </div>
      <div className={styles.ticket}>
        <PaperEdge side="top" className="text-background" />
        <div
          className={`${styles.paper} animate-pulse space-y-6 bg-background px-5 pt-5 pb-10 sm:px-8`}
        >
          <div className="h-9 w-36 rounded-lg bg-muted" />
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="flex justify-between">
              <div className="h-5 w-1/2 rounded bg-muted" />
              <div className="h-5 w-16 rounded bg-muted" />
            </div>
          ))}
          <div className="h-20 rounded-lg bg-muted" />
          <div className="h-12 rounded-full bg-muted" />
        </div>
        <div className="hidden lg:block">
          <PaperEdge side="bottom" className="text-background" />
        </div>
      </div>
    </div>
  );
}
