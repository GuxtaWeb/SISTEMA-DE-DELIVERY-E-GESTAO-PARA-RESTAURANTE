import Form from "next/form";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FieldError } from "@/components/ui/field-frame";
import wrap from "@/components/ui/wrap.module.css";
import {
  comparisonOptions,
  FINANCE_PATH,
  type FinanceComparison,
  type FinanceView,
} from "@/lib/panel/finance-view";
import { OptionLinks } from "./option-links";

/** Com o que o período é comparado. */
export function ComparisonPicker({
  comparison: { from, to, isChosen, error },
  view,
  today,
}: {
  comparison: FinanceComparison;
  view: FinanceView;
  today: string;
}) {
  const errorId = useId();
  const invalid = {
    "aria-invalid": error !== undefined,
    "aria-describedby": error ? errorId : undefined,
  };
  const hidden = Object.entries(view.params).filter(
    ([name]) => name !== "comparar_de" && name !== "comparar_ate",
  );

  return (
    <div className="flex flex-col gap-3">
      <OptionLinks label="Comparar com" options={comparisonOptions(view)} />
      {isChosen && (
        <Form
          // Trocar o período troca as datas sugeridas nos campos.
          key={`${view.period.from} ${view.period.to}`}
          action={FINANCE_PATH}
          scroll={false}
          className="flex flex-wrap items-end gap-2"
        >
          {hidden.map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <Field
            label="Comparar de"
            type="date"
            name="comparar_de"
            defaultValue={from}
            max={today}
            required
            className="min-w-0 flex-[1_1_10rem]"
            {...invalid}
          />
          <Field
            label="Comparar até"
            type="date"
            name="comparar_ate"
            defaultValue={to}
            max={today}
            required
            className="min-w-0 flex-[1_1_10rem]"
            {...invalid}
          />
          <Button type="submit" size="lg" className={wrap.button}>
            Comparar
          </Button>
          {error && (
            <div id={errorId} role="alert" className="basis-full">
              <FieldError>{error}</FieldError>
            </div>
          )}
        </Form>
      )}
    </div>
  );
}
