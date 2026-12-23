import Link from "next/link";
import { navLinks } from "./nav-links";

type Props = { current: string; pendingCount: number };

export function PanelNav({ current, pendingCount }: Props) {
  return (
    <nav aria-label="Painel">
      <ul className="flex gap-1 lg:flex-col">
        {navLinks.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === current ? "page" : undefined}
              className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 font-semibold hover:bg-card/70 focus-visible:outline-2 focus-visible:-outline-offset-2 aria-[current=page]:bg-card aria-[current=page]:shadow-[inset_0_0_0_1px_var(--border)]"
            >
              <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              {label}
              {href === "/admin/pedidos" && pendingCount > 0 && (
                <span className="ml-auto min-w-6 rounded-full bg-primary px-1.5 text-center text-sm leading-6 font-bold text-primary-foreground tabular-nums">
                  <span aria-hidden="true">{pendingCount}</span>
                  <span className="sr-only">
                    , {pendingCount} aguardando confirmação
                  </span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
