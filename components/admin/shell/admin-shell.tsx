"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LeaveGuardDialog } from "@/components/admin/leave-guard";
import { useOrders } from "@/components/admin/orders/orders-source";
import { BrandImage } from "@/components/brand/brand-image";
import { BrandMark } from "@/components/brand/brand-mark";
import { Logo } from "@/components/brand/logo";
import { Notices } from "@/components/ui/notices";
import { ANNOUNCER_ID } from "@/lib/utils/announce";
import type { Brand } from "@/types/restaurant";
import { Account } from "./account";
import { AccountMenu } from "./account-menu";
import styles from "./admin-shell.module.css";
import { CONTENT_ID } from "./content-id";
import { currentHref, navGroups, type NavGroup } from "./nav-links";
import { BarNav, SideNav } from "./panel-nav";
import { StoreSwitch } from "./store-switch";

type Props = {
  brand: Brand;
  email: string;
  /** Só para o exemplo: no painel, vale o endereço. */
  current?: string;
  links?: NavGroup[];
  /** A tela: um `AdminPage`. */
  children: ReactNode;
};

/**
 * A moldura do painel, que não se desmonta ao trocar de tela. O contador e o
 * Sair vêm do contexto dos pedidos.
 */
export function AdminShell({
  brand,
  email,
  current,
  links = navGroups,
  children,
}: Props) {
  const pathname = usePathname();
  const { pendingCount, isExpired, signOut } = useOrders();
  const nav = {
    groups: links,
    current: current ?? currentHref(pathname, links),
    pendingCount,
  };

  return (
    <div className={styles.shell}>
      <a
        href={`#${CONTENT_ID}`}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-3 focus:font-semibold focus:shadow-lg"
      >
        Pular para o conteúdo
      </a>

      <aside className={styles.sidebar}>
        <div className="px-3 [--logo-room:8.25rem]">
          <Logo brand={brand} className="text-xl" />
        </div>
        <StoreSwitch className="border border-input bg-card" />
        <SideNav {...nav} />
        <div className="mt-auto">
          <Account email={email} logout={signOut} />
        </div>
      </aside>

      <section aria-label="Topo do painel" className={styles.topBar}>
        <span className="flex shrink-0">
          {brand.logo ? (
            <BrandImage
              logo={brand.logo}
              alt=""
              height="2.25rem"
              maxWidth="5rem"
              pixels={80}
            />
          ) : (
            <BrandMark className="size-9" />
          )}
          <span className="sr-only">{brand.name}</span>
        </span>
        <BarNav {...nav} />
        <div className="ml-auto">
          <AccountMenu email={email} logout={signOut} />
        </div>
      </section>

      <div className={styles.body}>
        <div
          className="flex-none border-b border-border bg-card lg:hidden"
          data-above-notices
        >
          <StoreSwitch />
        </div>
        <div role="alert" data-above-notices>
          {isExpired && (
            <p className={styles.expired}>
              <span>
                Sua entrada venceu. O que você digitou continua aqui.
              </span>
              {/* Outra aba: esta guarda o que ainda não foi salvo. */}
              <a
                href="/admin/login"
                target="_blank"
                rel="noopener"
                className="inline-flex min-h-11 items-center rounded-md underline underline-offset-4 focus-visible:outline-2"
              >
                Entrar de novo
                <span className="sr-only"> (abre em outra aba)</span>
              </a>
            </p>
          )}
        </div>
        <div id={CONTENT_ID} tabIndex={-1} className={styles.content}>
          {children}
        </div>
      </div>

      <p id={ANNOUNCER_ID} aria-live="polite" className="sr-only" />
      <Notices />
      <LeaveGuardDialog />
    </div>
  );
}
