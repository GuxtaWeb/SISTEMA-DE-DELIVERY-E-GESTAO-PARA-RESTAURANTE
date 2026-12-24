"use client";

import type { ReactNode } from "react";
import { OrderAlerts } from "@/components/admin/orders/order-alerts";
import { SoundButton } from "@/components/admin/orders/sound-button";
import styles from "./admin-shell.module.css";

type Props = {
  title: string;
  /** O que fica à direita do cabeçalho, antes do botão de som. */
  tools?: ReactNode;
  children: ReactNode;
  /** Falso só em Pedidos, que desenha os avisos com a lista dela. */
  showsAlerts?: boolean;
};

/** Uma tela do painel: cabeçalho, avisos de pedido e o conteúdo. */
export function AdminPage({
  title,
  tools,
  children,
  showsAlerts = true,
}: Props) {
  return (
    <>
      <header className={styles.header} data-above-notices>
        <h1 className="min-w-0 text-xl font-semibold tracking-[-0.02em] wrap-anywhere lg:text-2xl">
          {title}
        </h1>
        <div className={styles.tools}>
          {tools}
          <SoundButton />
        </div>
      </header>
      {showsAlerts && <OrderAlerts />}
      <main className={styles.main}>{children}</main>
    </>
  );
}
