"use client";

import Link from "next/link";
import { useStoreNav } from "./store-nav-context";

type Props = { title: string; links: { href: string; label: string }[] };

export function FooterLinks({ title, links }: Props) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-1 font-semibold text-scene-accent">{title}</h2>
      <ul>
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex min-h-12 min-w-12 items-center underline-offset-4 hover:underline"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Os mesmos caminhos do cabeçalho: por isso vêm do contexto. */
export function StoreFooterLinks() {
  return <FooterLinks title="Loja" links={useStoreNav().links} />;
}
