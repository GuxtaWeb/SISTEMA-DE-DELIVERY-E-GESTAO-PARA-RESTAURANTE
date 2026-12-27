"use client";

import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useOptimistic, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FieldError } from "@/components/ui/field-frame";
import { SelectField } from "@/components/ui/select-field";
import wrap from "@/components/ui/wrap.module.css";
import {
  expensesHref,
  EXPENSES_PATH,
  type ExpenseFilter,
} from "@/lib/panel/expenses";
import { EXPENSE_CATEGORY } from "@/lib/panel/finance-text";
import { periodOptions, type PeriodKey } from "@/lib/panel/period";
import { expenseCategories } from "@/lib/validations/expense";
import type { ExpenseCategory } from "@/types/finance";

const ALL = "todas";

const categoryOptions: { value: ExpenseCategory | typeof ALL; label: string }[] =
  [
    { value: ALL, label: "Todas" },
    ...expenseCategories.map((value) => ({
      value,
      label: EXPENSE_CATEGORY[value],
    })),
  ];

/** Período e categoria, guardados no endereço. Trocar um volta à página 1. */
export function ExpenseFilters({
  filter,
  today,
}: {
  filter: ExpenseFilter;
  today: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [category, showCategory] = useOptimistic(filter.category);
  const errorId = useId();

  const { key, from, to, error } = filter.period;
  // Quem ainda não escolheu data nenhuma não errou.
  const shown = from || to ? error : undefined;
  const invalid = {
    "aria-invalid": shown !== undefined,
    "aria-describedby": shown ? errorId : undefined,
  };

  /** "Escolher datas" começa do período que está na tela. */
  const periodHref = (next: PeriodKey) =>
    expensesHref(EXPENSES_PATH, {
      period: { key: next, from, to },
      category,
      page: 1,
    });

  function choose(value: ExpenseCategory | typeof ALL) {
    const next = value === ALL ? null : value;
    startTransition(() => {
      showCategory(next);
      router.push(
        expensesHref(EXPENSES_PATH, { ...filter, category: next, page: 1 }),
      );
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Período">
        <ul className="flex flex-wrap gap-2">
          {periodOptions.map((option) => (
            <li key={option.key} className="max-w-full">
              <Link
                href={periodHref(option.key)}
                aria-current={option.key === key ? "page" : undefined}
                className={buttonVariants({
                  variant: option.key === key ? "default" : "outline",
                  size: "lg",
                  className: wrap.button,
                })}
              >
                {option.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {key === "personalizado" && (
        <Form
          // Outro período escolhido refaz os campos com as datas dele.
          key={`${from} ${to}`}
          action={EXPENSES_PATH}
          className="flex flex-wrap items-end gap-2"
        >
          <input type="hidden" name="periodo" value="personalizado" />
          {category && <input type="hidden" name="categoria" value={category} />}
          <Field
            label="De"
            type="date"
            name="de"
            defaultValue={from}
            max={today}
            required
            className="min-w-0 flex-[1_1_10rem]"
            {...invalid}
          />
          <Field
            label="Até"
            type="date"
            name="ate"
            defaultValue={to}
            max={today}
            required
            className="min-w-0 flex-[1_1_10rem]"
            {...invalid}
          />
          <Button type="submit" size="lg" className={wrap.button}>
            Ver despesas
          </Button>
          {shown && (
            <div id={errorId} role="alert" className="basis-full">
              <FieldError>{shown}</FieldError>
            </div>
          )}
        </Form>
      )}

      <SelectField
        label="Categoria"
        options={categoryOptions}
        value={category ?? ALL}
        onValueChange={choose}
        className="w-full max-w-xs"
      />
    </div>
  );
}
