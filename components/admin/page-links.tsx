import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";

/** Anterior e próxima, para lista em páginas. Uma página só não tem nada. */
export function PageLinks({
  label,
  page,
  pages,
  pageHref,
}: {
  label: string;
  page: number;
  pages: number;
  pageHref: (page: number) => string;
}) {
  if (pages <= 1) return null;
  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <PageLink href={page > 1 ? pageHref(page - 1) : null}>Anterior</PageLink>
      <span>
        Página {page} de {pages}
      </span>
      <PageLink href={page < pages ? pageHref(page + 1) : null}>
        Próxima
      </PageLink>
    </nav>
  );
}

/** Sem endereço, é a ponta da lista. */
function PageLink({ href, children }: { href: string | null; children: string }) {
  const style = buttonVariants({
    variant: "outline",
    size: "lg",
    className: wrap.button,
  });
  return href ? (
    <Link href={href} className={style}>
      {children}
    </Link>
  ) : (
    <span aria-hidden="true" className={`${style} opacity-50`}>
      {children}
    </span>
  );
}
