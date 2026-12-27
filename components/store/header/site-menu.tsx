"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, type MouseEvent } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { StoreNav } from "@/lib/catalog/store-nav";
import type { Brand } from "@/types/restaurant";

const HOME = { href: "/", label: "Início" };

type Props = { brand: Brand; links: StoreNav["links"] };

/**
 * Menu do celular. Com JavaScript é um diálogo modal, que prende o foco; sem
 * ele, o popover do navegador ainda abre.
 */
export function SiteMenu({ brand, links }: Props) {
  const id = useId();
  const menuRef = useRef<HTMLDialogElement>(null);

  function open(event: MouseEvent) {
    event.preventDefault();
    menuRef.current?.showModal();
  }

  function close() {
    const menu = menuRef.current;
    if (menu?.matches(":modal")) menu.close();
    else menu?.hidePopover();
  }

  // O lg:hidden fica no botão: num ancestral, alargar a tela com o menu aberto
  // o esconderia e deixaria a página travada.
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        onClick={open}
        aria-label="Abrir o menu"
        className={buttonVariants({
          variant: "bare",
          size: "icon-lg",
          className: "max-[19rem]:w-[max(44px,14vw)] lg:hidden",
        })}
      >
        <Menu strokeWidth={1.75} />
      </button>
      <dialog
        ref={menuRef}
        id={id}
        popover="auto"
        aria-label="Menu"
        style={sceneStyle(scenes.brasa.palette)}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none -translate-x-8 flex-col overflow-y-auto border-0 bg-scene-stage px-2 pb-8 text-scene-ink opacity-0 transition-[opacity,translate,display,overlay] transition-discrete duration-240 ease-settle open:flex open:translate-x-0 open:opacity-100 sm:px-6 starting:open:-translate-x-8 starting:open:opacity-0 backdrop:bg-transparent"
      >
        <div className="flex h-(--header) shrink-0 items-center [--logo-room:calc(100vw-8.5rem)] sm:[--logo-room:20rem]">
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            onClick={(event) => {
              event.preventDefault();
              close();
            }}
            aria-label="Fechar o menu"
            className={buttonVariants({ variant: "bare", size: "icon-lg" })}
          >
            <X strokeWidth={1.75} />
          </button>
          <Logo
            brand={brand}
            fits={10}
            className="px-1 text-[1.35rem] sm:text-2xl"
          />
        </div>
        <div className="grid min-h-0 flex-1 place-items-center bg-radial-[closest-side] from-scene-glow/70 via-scene-backdrop to-transparent">
          <BrandMark className="size-[min(38vw,70%)]" />
        </div>
        <nav>
          <ul className="px-3">
            {[HOME, ...links].map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={close}
                  className="flex min-h-14 items-center py-2 font-display text-[clamp(1.6rem,8vw,2.75rem)] leading-tight max-[19rem]:min-h-[56px] max-[19rem]:text-[10vw] active:text-scene-accent"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </dialog>
    </>
  );
}
