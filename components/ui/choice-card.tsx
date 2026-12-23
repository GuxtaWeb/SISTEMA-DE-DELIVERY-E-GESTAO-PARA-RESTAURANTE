import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"input">, "type"> & {
  icon: LucideIcon;
  title: string;
  description: string;
};

/** Uma escolha entre poucas, com ícone. Várias juntas formam o grupo. */
export function ChoiceCard({
  icon: Icon,
  title,
  description,
  className = "",
  ...input
}: Props) {
  return (
    <label
      className={`flex min-h-19 cursor-pointer items-center gap-3.5 rounded-2xl border border-input px-4 py-3.5 transition-[background-color,border-color,color,scale] duration-240 hover:bg-muted active:scale-98 has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${className}`}
    >
      <input type="radio" className="sr-only" {...input} />
      <Icon className="size-6 shrink-0" strokeWidth={1.75} />
      <span>
        <span className="block leading-snug font-bold">{title}</span>
        <span className="block text-sm/snug text-pretty opacity-80">
          {description}
        </span>
      </span>
    </label>
  );
}
