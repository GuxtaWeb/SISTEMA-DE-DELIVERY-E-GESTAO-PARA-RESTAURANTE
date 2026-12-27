"use client";

import { Popover } from "@base-ui/react/popover";
import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { splitNav, type NavGroup, type NavLink } from "./nav-links";

type Props = {
  groups: NavGroup[];
  current: string | null;
  pendingCount: number;
};

const ITEM =
  "flex min-h-11 items-center rounded-lg font-semibold hover:bg-card/70 focus-visible:outline-2 focus-visible:-outline-offset-2 aria-[current]:bg-card aria-[current]:shadow-[inset_0_0_0_1px_var(--border)]";
const ROW = `${ITEM} gap-2.5 px-3`;
/** Ícone em cima do nome, para caberem quatro e a conta em 360 px. */
const STACKED = `${ITEM} relative w-full flex-col justify-center gap-0.5 px-0.5 text-xs`;

/** A lateral do computador: todos os grupos e links. */
export function SideNav({
  groups,
  current,
  pendingCount,
  name = "Painel",
}: Props & { name?: string }) {
  const id = useId();

  return (
    <nav aria-label={name} className="flex flex-col gap-4">
      {groups.map(({ label, links }, index) => (
        <div key={label ?? index}>
          {label && (
            <p
              id={`${id}-${index}`}
              className="px-3 pb-1 text-sm text-muted-foreground"
            >
              {label}
            </p>
          )}
          <ul
            aria-labelledby={label ? `${id}-${index}` : undefined}
            className="flex flex-col gap-1"
          >
            {links.map((link) => (
              <li key={link.href}>
                <Item
                  link={link}
                  isCurrent={link.href === current}
                  pendingCount={pendingCount}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** A barra do alto no celular: as principais e o resto em "Mais". */
export function BarNav({ groups, current, pendingCount }: Props) {
  const { bar, more } = splitNav(groups);
  const isStacked = bar.length + (more.length > 0 ? 1 : 0) > 1;

  return (
    <nav
      aria-label="Painel"
      data-stacked={isStacked || undefined}
      className={isStacked ? "min-w-0 flex-1" : "min-w-0"}
    >
      <ul className="flex flex-wrap gap-1">
        {bar.map((link) => (
          <li key={link.href} className={isStacked ? "min-w-min flex-1" : ""}>
            <Item
              link={link}
              isCurrent={link.href === current}
              pendingCount={pendingCount}
              isStacked={isStacked}
            />
          </li>
        ))}
        {more.length > 0 && (
          <li className="min-w-min flex-1">
            <More groups={more} current={current} pendingCount={pendingCount} />
          </li>
        )}
      </ul>
    </nav>
  );
}

function More({ groups, current, pendingCount }: Props) {
  const [openedAt, setOpenedAt] = useState<{ current: string | null } | null>(
    null,
  );
  // Fecha ao navegar, também pelo voltar.
  if (openedAt && openedAt.current !== current) setOpenedAt(null);
  const isInside = groups.some(({ links }) =>
    links.some(({ href }) => href === current),
  );

  return (
    <Popover.Root
      open={openedAt !== null}
      onOpenChange={(open) => setOpenedAt(open ? { current } : null)}
    >
      <Popover.Trigger
        aria-current={isInside ? "true" : undefined}
        className={STACKED}
      >
        <Ellipsis className="size-5" strokeWidth={1.75} aria-hidden="true" />
        Mais
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="z-50"
        >
          <Popover.Popup
            aria-label="Mais telas"
            // Qualquer link escolhido fecha, mesmo o da tela em que se está.
            onClick={(event) => {
              if ((event.target as Element).closest("a")) setOpenedAt(null);
            }}
            className="max-h-[var(--available-height)] w-64 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-input bg-secondary p-2 text-secondary-foreground shadow-lg"
          >
            <SideNav
              groups={groups}
              current={current}
              pendingCount={pendingCount}
              name="Mais telas"
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Item({
  link: { href, label, icon: Icon },
  isCurrent,
  pendingCount,
  isStacked,
}: {
  link: NavLink;
  isCurrent: boolean;
  pendingCount: number;
  isStacked?: boolean;
}) {
  const hasBadge = href === "/admin/pedidos" && pendingCount > 0;
  const icon = <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />;
  const badge = hasBadge && (
    <span
      aria-hidden="true"
      data-badge
      className={`min-w-6 rounded-full bg-primary px-1.5 text-center text-sm font-bold text-primary-foreground tabular-nums ${isStacked ? "leading-5" : "ml-auto leading-6"}`}
    >
      {pendingCount}
    </span>
  );

  return (
    <Link
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      className={isStacked ? STACKED : ROW}
    >
      {isStacked ? (
        // Lado a lado: com a letra grande, o número não cobre o ícone.
        <span className="flex items-center gap-0.5">
          {icon}
          {badge}
        </span>
      ) : (
        icon
      )}
      <span>{label}</span>
      {!isStacked && badge}
      {hasBadge && (
        <span className="sr-only">
          , {pendingCount} aguardando confirmação
        </span>
      )}
    </Link>
  );
}
