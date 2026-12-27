import { Plus } from "lucide-react";
import Link from "next/link";
import { cardStyle } from "@/components/admin/dashboard/figure-card";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { formatBRL } from "@/lib/calculations/money";
import {
  expensePageCount,
  expensesHref,
  EXPENSES_PATH,
  type ExpenseFilter,
} from "@/lib/panel/expenses";
import { dayText, EXPENSE_CATEGORY } from "@/lib/panel/finance-text";
import type { Expense } from "@/types/finance";
import { PageList } from "./page-list";

export function NewExpenseLink({ label }: { label: string }) {
  return (
    <Link
      href={`${EXPENSES_PATH}/nova`}
      className={buttonVariants({ size: "lg", className: wrap.button })}
    >
      <Plus strokeWidth={1.75} aria-hidden="true" />
      {label}
    </Link>
  );
}

/** Uma página de despesas. */
export function ExpenseList({
  expenses,
  count,
  filter,
  pageHref = (page) => expensesHref(EXPENSES_PATH, { ...filter, page }),
}: {
  expenses: Expense[];
  /** Quantas há no filtro inteiro. */
  count: number;
  /** Com a página que veio, e não a pedida. */
  filter: ExpenseFilter;
  /** O endereço de outra página, na tela em que a lista está. */
  pageHref?: (page: number) => string;
}) {
  if (count === 0) {
    const { category } = filter;
    return (
      <div className={`${cardStyle} flex flex-col items-center gap-3 py-8`}>
        <p className="text-center text-pretty text-muted-foreground">
          {category
            ? `Nenhuma despesa de ${EXPENSE_CATEGORY[category]} neste período.`
            : "Nenhuma despesa neste período."}
        </p>
        <NewExpenseLink label="Lançar despesa" />
      </div>
    );
  }

  const { page } = filter;
  const pages = expensePageCount(count);

  return (
    <div className="flex flex-col gap-3">
      <PageList
        label={pages > 1 ? `Despesas, página ${page} de ${pages}` : "Despesas"}
        page={page}
      >
        {expenses.map((expense) => (
          <li key={expense.id}>
            <ExpenseRow expense={expense} filter={filter} />
          </li>
        ))}
      </PageList>
      {pages > 1 && (
        <nav
          aria-label="Páginas de despesas"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <PageLink href={page > 1 ? pageHref(page - 1) : null}>
            Anterior
          </PageLink>
          <span>
            Página {page} de {pages}
          </span>
          <PageLink href={page < pages ? pageHref(page + 1) : null}>
            Próxima
          </PageLink>
        </nav>
      )}
    </div>
  );
}

/** Sem endereço, é a ponta da lista. */
function PageLink({ href, children }: { href: string | null; children: string }) {
  const style = buttonVariants({ variant: "outline", size: "lg", className: wrap.button });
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

function ExpenseRow({
  expense: { id, name, category, amountCents, spentOn, description },
  filter,
}: {
  expense: Expense;
  filter: ExpenseFilter;
}) {
  return (
    <Link
      // O filtro vai junto: ao salvar, volta-se à mesma lista.
      href={expensesHref(`${EXPENSES_PATH}/${id}`, filter)}
      className={`${cardStyle} flex min-h-11 flex-wrap justify-between gap-x-4 focus-visible:outline-2`}
    >
      <span className="min-w-0 font-semibold underline underline-offset-4">
        {name}
      </span>{" "}
      <span className="font-semibold tabular-nums">
        {formatBRL(amountCents)}
      </span>{" "}
      <span className="flex basis-full flex-wrap gap-x-4 text-sm text-muted-foreground">
        <span className="tabular-nums">{dayText(spentOn)}</span>{" "}
        <span>{EXPENSE_CATEGORY[category]}</span>
      </span>{" "}
      {description && (
        <span className="line-clamp-2 basis-full text-sm">{description}</span>
      )}
    </Link>
  );
}
