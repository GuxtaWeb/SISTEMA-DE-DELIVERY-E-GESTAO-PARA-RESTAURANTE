"use client";

import Link from "next/link";
import { useBrand } from "@/components/brand/brand-context";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { useStoreNav } from "@/components/store/store-nav-context";
import { CartButton } from "./cart-button";
import { SearchLink } from "./search-link";
import { SiteMenu } from "./site-menu";

type Props = {
  /** Só muda onde há dois cabeçalhos na mesma página. */
  navLabel?: string;
};

/**
 * Cabeçalho da loja. As cores vêm de onde ele está: dentro de um palco segue a
 * cena, no papel segue a tinta. A marca vem do contexto do layout.
 */
export function StoreHeader({ navLabel = "Principal" }: Props) {
  const brand = useBrand();
  const { links } = useStoreNav();

  return (
    <header className="flex h-(--header) items-center px-2 sm:px-6 lg:px-10">
      <SiteMenu brand={brand} links={links} />
      <Link
        href="/"
        aria-label={`${brand.name}, página inicial`}
        // O que sobra entre o menu e os botões, menos o símbolo.
        className="flex h-12 min-w-0 items-center rounded-full px-1 [--logo-room:calc(100vw-13.5rem)] max-[19rem]:[--logo-room:calc(58vw-4.4rem)] sm:[--logo-room:18rem] lg:px-0 lg:[--logo-room:11rem] xl:[--logo-room:18rem]"
      >
        <Logo brand={brand} className="text-[1.35rem] sm:text-2xl" />
      </Link>
      <nav aria-label={navLabel} className="ml-8 hidden lg:block">
        <ul className="flex">
          {links.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                className={buttonVariants({ variant: "bare", size: "nav" })}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-auto flex items-center sm:gap-1">
        <SearchLink />
        <CartButton />
      </div>
    </header>
  );
}
