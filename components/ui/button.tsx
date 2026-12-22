import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";

/** Base do shadcn/ui com a forma da marca: pílula que cede ao toque. */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border font-semibold whitespace-nowrap transition-[background-color,border-color,color,scale] duration-120 select-none focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-97 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-[color-mix(in_oklab,var(--primary),var(--foreground)_16%)]",
        outline: "border-input hover:bg-muted",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklab,var(--secondary),var(--foreground)_7%)]",
        ghost: "border-transparent hover:bg-muted",
        destructive:
          "border-transparent bg-destructive text-white hover:bg-[color-mix(in_oklab,var(--destructive),#000_14%)]",
        /** Sobre um palco: as cores acompanham a cena. */
        scene:
          "border-transparent bg-scene-accent text-scene-accent-ink outline-scene-ink hover:bg-[color-mix(in_oklab,var(--scene-accent),var(--scene-ink)_18%)]",
        sceneOutline:
          "border-[color-mix(in_oklab,var(--scene-ink)_42%,transparent)] text-scene-ink outline-scene-ink hover:bg-[color-mix(in_oklab,var(--scene-ink)_12%,transparent)]",
        /** Só o conteúdo, na cor de quem está em volta: cabeçalho e barras. */
        bare: "border-transparent outline-current hover:bg-current/12",
      },
      size: {
        default: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
        "icon-lg": "size-12 text-xl",
        nav: "h-12 px-4 text-[0.95rem]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

/**
 * className soma, não substitui: outro tamanho ou cor é uma variante. Sem a
 * mescla de classes do shadcn, cada página da loja carrega 11 KB a menos.
 */
function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      type={type}
      data-slot="button"
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  );
}

export { Button, buttonVariants };
