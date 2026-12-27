"use client";

import { RotateCw, X } from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import wrap from "@/components/ui/wrap.module.css";
import { formatBRL } from "@/lib/calculations/money";
import { createCustomerSearch } from "@/lib/panel/customer-search";
import {
  formatDay,
  foundText,
  orderCountText,
  pageCount,
} from "@/lib/panel/customer-text";
import { loadCustomers } from "@/lib/panel/load-customers";
import { countText } from "@/lib/utils/count";
import { goToLogin } from "@/lib/utils/panel-exit";
import { formatPhone } from "@/lib/utils/phone";
import { SEARCH_MAX } from "@/lib/validations/customers";
import type {
  CustomerList as Customers,
  CustomerSummary,
} from "@/types/customer";

export function CustomerList({ initial }: { initial: Customers }) {
  const [search] = useState(() =>
    createCustomerSearch({ initial, load: loadCustomers, onLost: goToLogin }),
  );
  const { list, shown, wanted, status } = useSyncExternalStore(
    search.subscribe,
    search.get,
    search.get,
  );
  const [typed, setTyped] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    search.resume();
    return () => search.pause();
  }, [search]);

  function submit(event: FormEvent) {
    event.preventDefault();
    search.submit(typed);
  }

  function clear() {
    setTyped("");
    search.submit("");
    input.current?.focus();
  }

  function retry() {
    search.retry();
    // O botão some ao tentar: o foco vai para o campo.
    input.current?.focus();
  }

  const isLoading = status === "loading";
  const isFailed = status === "failed";
  // A lista de outra busca não fica embaixo do aviso de falha.
  const showsList = !isFailed || shown.search === wanted.search;
  const hasNobody = list.total === 0 && shown.search === "";
  const pages = pageCount(list.total);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 p-[min(0.75rem,4vw)]">
      {/* Sem `name` no campo: antes do JavaScript, a busca não vai ao endereço. */}
      <form
        role="search"
        method="post"
        onSubmit={submit}
        className="flex flex-wrap items-end gap-2"
      >
        <Field
          ref={input}
          label="Buscar por nome ou telefone"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={SEARCH_MAX}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            search.type(event.target.value);
          }}
          // O "x" do navegador dá lugar ao botão, que tem nome e 44 px.
          className="min-w-0 flex-[1_1_12rem] [&_input::-webkit-search-cancel-button]:appearance-none"
        />
        {typed && (
          <Button
            variant="outline"
            size="lg"
            className={wrap.button}
            onClick={clear}
          >
            <X strokeWidth={1.75} aria-hidden="true" />
            Limpar busca
          </Button>
        )}
      </form>

      <p aria-live="polite" className="text-sm text-muted-foreground">
        {isFailed ? "" : foundText(list.total, shown.search, shown.page)}
      </p>

      {isFailed && (
        <div role="alert" className="rounded-lg border bg-card p-4 text-center">
          <p className="mb-3 font-semibold text-balance">
            Não conseguimos buscar os clientes.
          </p>
          <Button size="lg" className={wrap.button} onClick={retry}>
            <RotateCw strokeWidth={1.75} aria-hidden="true" />
            Tentar de novo
          </Button>
        </div>
      )}

      {showsList && (
        <div
          aria-busy={isLoading}
          className={`flex flex-col gap-3 ${isLoading ? "opacity-60" : ""}`}
        >
          {list.customers.length > 0 ? (
            <ul aria-label="Clientes" className="flex flex-col gap-2">
              {list.customers.map((customer) => (
                <li key={customer.id}>
                  <CustomerRow customer={customer} timeZone={list.timeZone} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-2 py-12 text-center">
              <p className="text-lg font-semibold text-balance">
                {hasNobody
                  ? "Nenhum cliente ainda."
                  : "Não achamos ninguém com essa busca."}
              </p>
              <p className="mt-1 text-pretty text-muted-foreground">
                {hasNobody
                  ? "Quem fizer um pedido aparece aqui."
                  : "Confira o nome ou o telefone."}
              </p>
            </div>
          )}

          {pages > 1 && (
            <nav
              aria-label="Páginas de clientes"
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <PageButton
                isOff={isLoading || shown.page <= 1}
                onClick={() => search.goTo(shown.page - 1)}
              >
                Anterior
              </PageButton>
              <span>
                Página {countText(shown.page)} de {countText(pages)}
              </span>
              <PageButton
                isOff={isLoading || shown.page >= pages}
                onClick={() => search.goTo(shown.page + 1)}
              >
                Próxima
              </PageButton>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}

/** `aria-disabled`, e não `disabled`: o botão continua com o foco. */
function PageButton({
  isOff,
  onClick,
  children,
}: {
  isOff: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <Button
      variant="outline"
      size="lg"
      className={`${wrap.button} aria-disabled:opacity-50`}
      aria-disabled={isOff}
      onClick={isOff ? undefined : onClick}
    >
      {children}
    </Button>
  );
}

function CustomerRow({
  customer: { id, name, phone, orders, spentCents, lastOrderAt },
  timeZone,
}: {
  customer: CustomerSummary;
  timeZone: string;
}) {
  return (
    <Link
      href={`/admin/clientes/${id}`}
      className="block min-h-11 rounded-lg border bg-card p-[min(0.75rem,4vw)] wrap-anywhere focus-visible:outline-2"
    >
      <span className="block font-semibold underline underline-offset-4">
        {name}
      </span>{" "}
      <span className="block">{formatPhone(phone)}</span>{" "}
      <span className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
        <span>{orderCountText(orders)}</span>{" "}
        <span>Total gasto: {formatBRL(spentCents)}</span>{" "}
        {lastOrderAt && <span>último em {formatDay(lastOrderAt, timeZone)}</span>}
      </span>
    </Link>
  );
}
