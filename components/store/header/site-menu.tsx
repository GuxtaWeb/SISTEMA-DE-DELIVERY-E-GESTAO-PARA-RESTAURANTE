"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { storeLinks } from "@/config/navigation";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";

const links = [{ href: "/", label: "Início" }, ...storeLinks];

/** Menu do celular. Usa o popover do navegador: abre até sem JavaScript. */
export function SiteMenu() {
  const id = useId();
  const menuRef = useRef<HTMLElement>(null);
  const close = () => menuRef.current?.hidePopover();

  return (
    <div className="lg:hidden">
      <button
        type="button"
        popoverTarget={id}
        aria-label="Abrir o menu"
        className={buttonVariants({ variant: "bare", size: "icon-lg" })}
      >
        <Menu strokeWidth={1.75} />
      </button>
      <nav
        ref={menuRef}
        id={id}
        popover="auto"
        aria-label="Menu"
        style={sceneStyle(scenes.brasa.palette)}
        className="fixed inset-0 h-dvh w-full max-w-none -translate-x-8 flex-col border-0 bg-scene-stage px-2 pb-8 text-scene-ink opacity-0 transition-[opacity,translate,display,overlay] transition-discrete duration-240 ease-settle open:flex open:translate-x-0 open:opacity-100 sm:px-6 starting:open:-translate-x-8 starting:open:opacity-0"
      >
        <div className="flex h-(--header) shrink-0 items-center">
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-label="Fechar o menu"
            className={buttonVariants({ variant: "bare", size: "icon-lg" })}
          >
            <X strokeWidth={1.75} />
          </button>
          <Logo className="px-1 text-[1.35rem] sm:text-2xl" />
        </div>
        <div className="grid min-h-0 flex-1 place-items-center bg-radial-[closest-side] from-scene-glow/70 via-scene-backdrop to-transparent">
          <BrandMark className="size-[min(38vw,70%)]" />
        </div>
        <ul className="px-3">
          {links.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={close}
                className="flex min-h-14 items-center py-2 font-display text-[clamp(1.6rem,8vw,2.75rem)] leading-tight active:text-scene-accent"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
