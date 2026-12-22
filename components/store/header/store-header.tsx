import { Search } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { searchHref, storeLinks } from "@/config/navigation";
import { CartButton } from "./cart-button";
import { SiteMenu } from "./site-menu";

/**
 * Cabeçalho da loja. As cores vêm de onde ele está: dentro de um palco segue a
 * cena, no papel segue a tinta.
 */
export function StoreHeader() {
  return (
    <header className="flex h-(--header) items-center px-2 sm:px-6 lg:px-10">
      <SiteMenu />
      <Link
        href="/"
        aria-label={`${brand.name}, página inicial`}
        className="flex h-12 items-center rounded-full px-1 lg:px-0"
      >
        <Logo className="text-[1.35rem] sm:text-2xl" />
      </Link>
      <nav aria-label="Principal" className="ml-8 hidden lg:block">
        <ul className="flex">
          {storeLinks.map(({ href, label }) => (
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
        <Link
          href={searchHref}
          aria-label="Buscar no cardápio"
          className={buttonVariants({ variant: "bare", size: "icon-lg" })}
        >
          <Search strokeWidth={1.75} />
        </Link>
        <CartButton />
      </div>
    </header>
  );
}
