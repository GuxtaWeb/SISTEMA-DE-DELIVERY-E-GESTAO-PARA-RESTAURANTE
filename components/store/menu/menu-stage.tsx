"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { SceneBackdrop } from "@/components/animations/scene-backdrop";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import styles from "./menu-stage.module.css";
import type { MenuTopic } from "./menu-topics";

type Props = {
  topics: MenuTopic[];
  active: MenuTopic;
  header: ReactNode;
  status: ReactNode;
  /** O campo de busca. */
  children: ReactNode;
};

/** Topo do cardápio: a cena, o prato e o título seguem a categoria escolhida. */
export function MenuStage({ topics, active, header, status, children }: Props) {
  const sceneIds = [...new Set(topics.map(({ sceneId }) => sceneId))];
  // Só carrega o prato de quem já foi escolhido; ele fica para sair de cena.
  const [firstKey] = useState(active.key);
  const [visited, setVisited] = useState([active.key]);
  if (!visited.includes(active.key)) setVisited([...visited, active.key]);

  return (
    <section
      className={styles.stage}
      style={sceneStyle(scenes[active.sceneId].palette)}
    >
      <SceneBackdrop
        layers={sceneIds.map((id) => ({ key: id, palette: scenes[id].palette }))}
        activeKey={active.sceneId}
      />
      <div aria-hidden="true" className={styles.dishes}>
        {topics
          // Sem foto, a sombra ficaria no chão sem prato em cima.
          .filter(({ key, images }) => visited.includes(key) && images.length > 0)
          .map(({ key, images }) => (
            <div
              key={key}
              data-active={key === active.key || undefined}
              data-first={key === firstKey || undefined}
              className={styles.dish}
            >
              {images.map((image) => (
                <Image
                  key={image.src}
                  {...image}
                  alt=""
                  sizes="(width >= 40rem) 440px, 48vw"
                  loading="eager"
                />
              ))}
            </div>
          ))}
      </div>
      <div className={styles.header}>{header}</div>
      <div
        className={`section flex flex-col pt-[calc(var(--header)+0.75rem)] pb-7 sm:pt-[calc(var(--header)+2rem)] sm:pb-14 ${styles.copy}`}
      >
        <div className="max-w-[54%] sm:max-w-[48%]">
          <h1
            key={active.key}
            className={`font-display text-[clamp(1.7rem,8vw,2.4rem)]/[1.05] tracking-[-0.012em] max-[19rem]:text-[11.5vw] sm:text-[clamp(3rem,5.4vw,4.75rem)]/[1.02] ${styles.title}`}
          >
            <span>{active.title}</span>
          </h1>
          {active.text && (
            <p
              key={`${active.key}-texto`}
              className="mt-2 animate-roll text-sm/snug text-pretty sm:mt-3 sm:text-lg/snug"
            >
              {active.text}
            </p>
          )}
          <div className="mt-1.5 text-sm sm:mt-3 sm:text-base">{status}</div>
        </div>
        <div className="mt-auto sm:max-w-104">{children}</div>
      </div>
    </section>
  );
}
