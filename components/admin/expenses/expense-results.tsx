import { cardStyle } from "@/components/admin/dashboard/figure-card";
import { figureStyle } from "@/components/admin/dashboard/money-value";
import { ReadFailed } from "@/components/admin/dashboard/read-failed";
import { formatBRL } from "@/lib/calculations/money";
import { attempt } from "@/lib/panel/dashboard-reads";
import { expenseCountText, type ExpenseFilter } from "@/lib/panel/expenses";
import { EXPENSE_CATEGORY } from "@/lib/panel/finance-text";
import type { Expense, ExpenseCategory } from "@/types/finance";
import type { Cents } from "@/types/order";
import { ExpenseList } from "./expense-list";

type Asked = { from: string; to: string; category: ExpenseCategory | null };

/** O total do filtro e a página da lista. Um pode falhar sem levar o outro. */
export async function ExpenseResults({
  filter,
  readTotal,
  readPage,
  pageHref,
}: {
  filter: ExpenseFilter;
  readTotal: (asked: Asked) => Promise<Cents>;
  readPage: (
    asked: Asked & { page: number },
  ) => Promise<{ expenses: Expense[]; count: number; page: number }>;
  /** O endereço de outra página, quando a lista está em outra tela. */
  pageHref?: (page: number) => string;
}) {
  const { period, category, page } = filter;
  const asked = { from: period.from, to: period.to, category };
  const [total, list] = await Promise.all([
    attempt(readTotal(asked), "o total das despesas"),
    attempt(readPage({ ...asked, page }), "as despesas"),
  ]);

  return (
    <div className="flex flex-col gap-3">
      <div className={cardStyle}>
        <p className="text-sm text-muted-foreground">
          {category
            ? `Total de ${EXPENSE_CATEGORY[category]} no período`
            : "Total de despesas no período"}
        </p>
        {total === null ? (
          <ReadFailed text="Não deu para somar as despesas" />
        ) : (
          <p className={figureStyle}>{formatBRL(total)}</p>
        )}
        {list && list.count > 0 && (
          <p className="text-sm text-muted-foreground">
            {expenseCountText(list.count)}
          </p>
        )}
      </div>
      {list ? (
        <ExpenseList
          expenses={list.expenses}
          count={list.count}
          filter={{ ...filter, page: list.page }}
          pageHref={pageHref}
        />
      ) : (
        <ReadFailed text="Não deu para ler as despesas" />
      )}
    </div>
  );
}
