import Image from "next/image";
import Link from "next/link";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes, type SceneId } from "@/lib/scenes/scenes";
import type { Catalog, Picture } from "@/types/catalog";
import styles from "./category-pots.module.css";
import { SectionTitle } from "./section-title";

type Pot = {
  href: string;
  name: string;
  sceneId: SceneId;
  /** Um prato no centro, ou até três juntos. */
  images: Picture[];
};

export function CategoryPots({ catalog }: { catalog: Catalog }) {
  const { categories, products } = catalog;
  if (categories.length === 0) return null;

  const pots: Pot[] = categories.map(({ id, slug, name, sceneId }) => ({
    href: `/cardapio?categoria=${slug}`,
    name,
    sceneId,
    images: products
      .filter(({ categoryId }) => categoryId === id)
      .flatMap(({ image }) => image ?? [])
      .slice(0, 1),
  }));
  // "Tudo" junta pratos que ainda não apareceram em nenhum tacho.
  const shown = pots.flatMap(({ images }) => images);
  const unseen = products
    .flatMap(({ image }) => image ?? [])
    .filter((image) => !shown.includes(image));

  return (
    <section aria-labelledby="categorias" className="section">
      <SectionTitle id="categorias" title="O que vai ser hoje?" />
      <ul className={`${styles.pots} mt-7 sm:mt-10`}>
        {pots.map((pot) => (
          <li key={pot.href} className="reveal">
            <PotLink {...pot} />
          </li>
        ))}
        <li className="reveal">
          <PotLink
            href="/cardapio"
            name="Tudo"
            sceneId="brasa"
            images={unseen.slice(0, 3)}
          />
        </li>
      </ul>
    </section>
  );
}

function PotLink({ href, name, sceneId, images }: Pot) {
  return (
    <Link href={href} className={styles.link}>
      <span
        aria-hidden="true"
        className={styles.pot}
        style={sceneStyle(scenes[sceneId].palette)}
      >
        <span className={styles.metal} />
        <span className={styles.food} />
        <span className={styles.dishes}>
          {images.map((image) => (
            <Image
              key={image.src}
              {...image}
              alt=""
              sizes="(width >= 48rem) 110px, 22vw"
            />
          ))}
        </span>
      </span>
      <span className="max-w-full text-sm/tight font-semibold text-balance wrap-anywhere sm:text-base/tight">
        {name}
      </span>
    </Link>
  );
}
