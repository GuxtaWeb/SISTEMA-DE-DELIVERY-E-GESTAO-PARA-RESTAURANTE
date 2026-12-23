import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Logo } from "@/components/brand/logo";
import { brand } from "@/config/brand";
import { ANNOUNCER_ID } from "@/lib/utils/announce";
import { Account, type AccountProps } from "./account";
import { AccountMenu } from "./account-menu";
import styles from "./admin-shell.module.css";
import { PanelNav } from "./panel-nav";

type Props = AccountProps & {
  current: string;
  pendingCount: number;
  title: string;
  /** O que fica à direita do cabeçalho. */
  tools?: ReactNode;
  children: ReactNode;
};

/** A moldura do painel: só apresentação, serve no servidor e no navegador. */
export function AdminShell({
  email,
  logout,
  current,
  pendingCount,
  title,
  tools,
  children,
}: Props) {
  const nav = <PanelNav current={current} pendingCount={pendingCount} />;

  return (
    <div className={styles.shell}>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-3 focus:font-semibold focus:shadow-lg"
      >
        Pular para o conteúdo
      </a>

      <aside className={styles.sidebar}>
        <div className="px-3">
          <Logo className="text-xl" />
        </div>
        {nav}
        <div className="mt-auto">
          <Account email={email} logout={logout} />
        </div>
      </aside>

      <div className={styles.topBar}>
        <span className="flex shrink-0">
          <BrandMark className="size-9" />
          <span className="sr-only">{brand.name}</span>
        </span>
        {nav}
        <div className="ml-auto">
          <AccountMenu email={email} logout={logout} />
        </div>
      </div>

      <div className={styles.body}>
        <header className={styles.header}>
          <h1 className="min-w-0 text-xl font-semibold tracking-[-0.02em] lg:text-2xl">
            {title}
          </h1>
          <div className="flex items-center gap-2">{tools}</div>
        </header>
        <main id="conteudo" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </div>

      <p id={ANNOUNCER_ID} aria-live="polite" className="sr-only" />
    </div>
  );
}
