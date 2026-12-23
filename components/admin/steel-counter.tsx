import { CopperPot } from "@/components/brand/copper-pot";
import styles from "./steel-counter.module.css";

/**
 * O tacho da loja, agora na cozinha: parede de chapa, calha e a bancada de
 * inox onde ele se apoia. Só decoração.
 */
export function SteelCounter({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`${styles.scene} ${className}`}>
      <div className={styles.wall} />
      <div className={styles.rail} />
      <div className={styles.top} />
      <div className={styles.front} />
      <CopperPot className={styles.pot} />
    </div>
  );
}
