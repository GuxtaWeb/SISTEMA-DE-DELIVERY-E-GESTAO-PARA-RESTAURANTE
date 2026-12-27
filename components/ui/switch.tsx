"use client";

import { Switch as Primitive } from "@base-ui/react/switch";
import { Check, LoaderCircle, X } from "lucide-react";
import { useId, type ReactNode } from "react";

type Props = {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Salvando no toque: o segundo é ignorado, sem perder o foco. */
  isSaving?: boolean;
  name?: string;
  className?: string;
};

/** Liga e desliga. O estado aparece na posição e no desenho, e não só na cor. */
export function Switch({
  label,
  hint,
  checked,
  onCheckedChange,
  isSaving,
  name,
  className = "",
}: Props) {
  const id = useId();
  const Icon = isSaving ? LoaderCircle : checked ? Check : X;

  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 max-[19rem]:flex-wrap max-[19rem]:gap-y-1 ${className}`}
    >
      <span className="min-w-0 wrap-anywhere max-[19rem]:basis-full">
        <span id={`${id}-nome`} className="block font-semibold">
          {label}
        </span>
        {hint && (
          <span
            id={`${id}-nota`}
            className="block text-sm text-pretty text-muted-foreground"
          >
            {hint}
          </span>
        )}
      </span>
      <Primitive.Root
        nativeButton
        render={<button type="button" />}
        name={name}
        checked={checked}
        onCheckedChange={(next) => {
          if (!isSaving) onCheckedChange(next);
        }}
        aria-labelledby={`${id}-nome`}
        aria-describedby={hint ? `${id}-nota` : undefined}
        aria-disabled={isSaving || undefined}
        aria-busy={isSaving || undefined}
        className="group flex h-11 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <span className="flex h-8 w-14 items-center rounded-full border border-input bg-muted p-0.5 group-data-checked:border-primary group-data-checked:bg-primary">
          <Primitive.Thumb className="grid size-6.5 place-items-center rounded-full bg-input text-white data-checked:translate-x-6 data-checked:bg-white data-checked:text-primary motion-safe:transition-transform motion-safe:duration-240">
            <Icon
              className={`size-4 ${isSaving ? "motion-safe:animate-spin" : ""}`}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </Primitive.Thumb>
        </span>
      </Primitive.Root>
    </label>
  );
}
