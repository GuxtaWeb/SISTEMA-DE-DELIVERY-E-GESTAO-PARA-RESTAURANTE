import Link from "next/link";
import { memo } from "react";
import { SceneTitle } from "@/components/store/scene-title";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { Slide } from "@/types/showcase";
import styles from "./banner.module.css";

type Props = { slide: Slide; position: string; isActive: boolean };

/** Texto de um slide. Leva a própria paleta, para sair com a cor que entrou. */
export const BannerCopy = memo(function BannerCopy({
  slide,
  position,
  isActive,
}: Props) {
  const { sceneId, eyebrow, title, description, primary, secondary } = slide;

  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={position}
      inert={!isActive}
      data-part="copy"
      data-active={isActive || undefined}
      className={`${styles.copy} text-scene-ink`}
      style={sceneStyle(scenes[sceneId].palette)}
    >
      <p
        data-part="eyebrow"
        className="mb-3 rounded-full border border-scene-accent px-4 py-1.5 text-sm font-semibold text-scene-accent"
      >
        {eyebrow}
      </p>
      <SceneTitle as="h2" lines={title} />
      <p
        data-part="text"
        className="max-w-[38ch] text-base/snug text-balance text-scene-muted sm:max-w-none sm:text-lg/snug"
      >
        {description}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        <Link
          href={primary.href}
          data-part="action"
          className={buttonVariants({
            variant: "scene",
            size: "lg",
            className: wrap.button,
          })}
        >
          {primary.label}
        </Link>
        {secondary && (
          <Link
            href={secondary.href}
            data-part="action"
            className={buttonVariants({
              variant: "sceneOutline",
              size: "lg",
              className: wrap.button,
            })}
          >
            {secondary.label}
          </Link>
        )}
      </div>
    </div>
  );
});
