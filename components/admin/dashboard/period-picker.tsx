import Form from "next/form";
import Link from "next/link";
import { useId } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FieldError } from "@/components/ui/field-frame";
import wrap from "@/components/ui/wrap.module.css";
import { periodOptions, type Period } from "@/lib/panel/period";

const PATH = "/admin/dashboard";

export function PeriodPicker({
  period: { key, from, to, error },
  today,
}: {
  period: Period;
  today: string;
}) {
  const errorId = useId();
  // Quem ainda não escolheu data nenhuma não errou.
  const shown = from || to ? error : undefined;
  const invalid = {
    "aria-invalid": shown !== undefined,
    "aria-describedby": shown ? errorId : undefined,
  };

  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Período">
        <ul className="flex flex-wrap gap-2">
          {periodOptions.map((option) => (
            <li key={option.key} className="max-w-full">
              <Link
                href={`${PATH}?periodo=${option.key}`}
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
        <Form action={PATH} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="periodo" value="personalizado" />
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
            Ver vendas
          </Button>
          {shown && (
            <div id={errorId} role="alert" className="basis-full">
              <FieldError>{shown}</FieldError>
            </div>
          )}
        </Form>
      )}
    </div>
  );
}
