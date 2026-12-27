import { ChevronLeft, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { formatBRL } from "@/lib/calculations/money";
import { statusText } from "@/lib/orders/status";
import {
  addressText,
  formatDay,
  pageCount,
} from "@/lib/panel/customer-text";
import { countText } from "@/lib/utils/count";
import { formatPhone, whatsappUrl } from "@/lib/utils/phone";
import type { CustomerDetail as Customer } from "@/types/customer";
import { EraseCustomer } from "./erase-customer";

const linkStyle = buttonVariants({
  variant: "outline",
  size: "lg",
  className: wrap.button,
});

export function CustomerDetail({
  customer,
  timeZone,
  page,
}: {
  customer: Customer;
  timeZone: string;
  page: number;
}) {
  const ids = useId();
  const chat = whatsappUrl(customer.phone);
  const pages = pageCount(customer.ordersTotal);
  const base = `/admin/clientes/${customer.id}`;
  const pageHref = (to: number) => (to === 1 ? base : `${base}?pagina=${to}`);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-[min(0.75rem,4vw)] wrap-anywhere">
      <Link href="/admin/clientes" className={`${linkStyle} self-start`}>
        <ChevronLeft strokeWidth={1.75} aria-hidden="true" />
        Todos os clientes
      </Link>

      <div>
        <h2 className="text-xl font-semibold">{customer.name}</h2>
        <p>{formatPhone(customer.phone)}</p>
        {chat && (
          <div className="mt-2 flex flex-wrap gap-2">
            <a
              href={chat}
              target="_blank"
              rel="noreferrer"
              referrerPolicy="no-referrer"
              className={linkStyle}
            >
              <MessageCircle strokeWidth={1.75} aria-hidden="true" />
              Conversar no WhatsApp
              <span className="sr-only"> (abre em outra aba)</span>
            </a>
            <a href={`tel:+${chat.split("/").pop()}`} className={linkStyle}>
              <Phone strokeWidth={1.75} aria-hidden="true" />
              Ligar
            </a>
          </div>
        )}
      </div>

      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-2">
        <Figure label="Pedidos">{countText(customer.orders)}</Figure>
        <Figure label="Total gasto" note="só pedidos concluídos">
          {formatBRL(customer.spentCents)}
        </Figure>
        <Figure label="Último pedido">
          {customer.lastOrderAt
            ? formatDay(customer.lastOrderAt, timeZone)
            : "Nenhum ainda"}
        </Figure>
        <Figure label="Cliente desde">
          {formatDay(customer.createdAt, timeZone)}
        </Figure>
      </dl>

      <section aria-labelledby={`${ids}-enderecos`}>
        <h3 id={`${ids}-enderecos`} className="mb-2 text-lg font-semibold">
          Endereços
        </h3>
        {customer.addresses.length === 0 ? (
          <p className="text-muted-foreground">
            Nenhum endereço: só retirou no balcão
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {customer.addresses.map((address) => (
              <li
                key={address.id}
                className="rounded-lg border bg-card p-[min(0.75rem,4vw)]"
              >
                {addressText(address)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby={`${ids}-pedidos`}>
        <h3 id={`${ids}-pedidos`} className="mb-2 text-lg font-semibold">
          Pedidos
        </h3>
        {customer.orderList.length === 0 ? (
          <p className="text-muted-foreground">
            {customer.ordersTotal === 0 ? (
              "Nenhum pedido ainda."
            ) : (
              <>
                Não há pedidos nesta página.{" "}
                <Link
                  href={base}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  Ver os mais recentes
                </Link>
              </>
            )}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {customer.orderList.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/admin/pedidos?pedido=${order.number}`}
                  className="flex min-h-11 flex-wrap justify-between gap-x-4 rounded-lg border bg-card p-[min(0.75rem,4vw)] focus-visible:outline-2"
                >
                  <span className="font-semibold underline underline-offset-4">
                    Pedido {order.number}
                  </span>{" "}
                  <span className="font-semibold">
                    {formatBRL(order.totalCents)}
                  </span>{" "}
                  <span className="flex basis-full flex-wrap gap-x-4 text-sm text-muted-foreground">
                    <span>{formatDay(order.createdAt, timeZone)}</span>{" "}
                    <span>{statusText(order.status)}</span>{" "}
                    <span>
                      {order.fulfillment === "delivery"
                        ? "Entrega"
                        : "Retirada"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && page <= pages && (
          <nav
            aria-label="Páginas de pedidos"
            className="mt-3 flex flex-wrap items-center justify-between gap-2"
          >
            <PageLink href={pageHref(Math.max(1, page - 1))} isOff={page === 1}>
              Anterior
            </PageLink>
            <span>
              Página {countText(page)} de {countText(pages)}
            </span>
            <PageLink
              href={pageHref(Math.min(pages, page + 1))}
              isOff={page === pages}
            >
              Próxima
            </PageLink>
          </nav>
        )}
      </section>

      <EraseCustomer
        id={customer.id}
        name={customer.name}
        ordersTotal={customer.ordersTotal}
      />
    </div>
  );
}

function Figure({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-[min(0.75rem,4vw)]">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold">{children}</dd>
      {note && <dd className="text-sm text-muted-foreground">{note}</dd>}
    </div>
  );
}

/** Na ponta, segue sendo o mesmo link, apagado: o foco não se perde. */
function PageLink({
  href,
  isOff,
  children,
}: {
  href: string;
  isOff: boolean;
  children: string;
}) {
  return (
    // Sem rolar: a lista troca no lugar.
    <Link
      href={href}
      scroll={false}
      aria-disabled={isOff}
      className={`${linkStyle} aria-disabled:opacity-50`}
    >
      {children}
    </Link>
  );
}
