import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { PendingLabel } from "./pending-label";

/** Escolhas que ficam no endereço. A página não volta para o alto. */
export function OptionLinks({
  label,
  options,
}: {
  label: string;
  options: { label: string; href: string; isCurrent: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => (
          <li key={option.label} className="max-w-full">
            <Link
              href={option.href}
              scroll={false}
              aria-current={option.isCurrent ? "true" : undefined}
              className={buttonVariants({
                variant: option.isCurrent ? "default" : "outline",
                size: "lg",
                className: wrap.button,
              })}
            >
              <PendingLabel>{option.label}</PendingLabel>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
