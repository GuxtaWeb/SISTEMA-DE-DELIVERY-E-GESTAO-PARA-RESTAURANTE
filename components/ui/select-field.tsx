"use client";

import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import { FieldNote, useFieldIds, type FieldNotes } from "./field-frame";
import { inputStyles } from "./input";
import { useCloseOnHide } from "./use-close-on-hide";

export type SelectOption<Value extends string> = {
  value: Value;
  label: string;
  hint?: ReactNode;
  isDisabled?: boolean;
};

type Props<Value extends string> = FieldNotes & {
  label: string;
  options: ReadonlyArray<SelectOption<Value>>;
  value: Value | null;
  onValueChange: (value: Value) => void;
  placeholder?: string;
  name?: string;
  ref?: Ref<HTMLButtonElement>;
  onBlur?: () => void;
  className?: string;
};

/** Uma escolha numa lista. */
export function SelectField<Value extends string>({
  label,
  hint,
  error,
  options,
  value,
  onValueChange,
  placeholder = "Escolha",
  name,
  ref,
  onBlur,
  className,
}: Props<Value>) {
  const { id, labelId, noteId, describedBy } = useFieldIds({ hint, error });
  const [isOpen, setIsOpen] = useState(false);
  useCloseOnHide(() => setIsOpen(false));

  return (
    <div className={className}>
      <Select.Root
        id={id}
        name={name}
        items={options}
        value={value}
        open={isOpen}
        onOpenChange={setIsOpen}
        onValueChange={(next) => next !== null && onValueChange(next as Value)}
      >
        <label id={labelId} htmlFor={id} className="mb-1.5 block font-semibold">
          {label}
        </label>
        <Select.Trigger
          ref={ref}
          onBlur={onBlur}
          aria-labelledby={labelId}
          aria-invalid={error !== undefined}
          aria-describedby={describedBy}
          className={`${inputStyles} flex min-h-12 cursor-pointer items-center justify-between gap-2 py-2 text-left max-[19rem]:px-[4vw]`}
        >
          <Select.Value
            placeholder={placeholder}
            className="min-w-0 wrap-anywhere data-placeholder:text-muted-foreground"
          />
          <Select.Icon className="flex shrink-0">
            <ChevronDown
              className="size-5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          {/* Abre embaixo, e não por cima do campo: o dedo não escolhe sem querer. */}
          <Select.Positioner
            alignItemWithTrigger={false}
            sideOffset={4}
            collisionPadding={8}
            className="z-50"
          >
            <Select.Popup className="max-h-[min(20rem,var(--available-height))] w-(--anchor-width) max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-lg border border-input bg-popover p-1 text-popover-foreground shadow-lg">
              <Select.List>
                {options.map((option) => (
                  <Select.Item
                    key={option.value}
                    value={option.value}
                    label={option.label}
                    disabled={option.isDisabled}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 py-2 outline-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:bg-muted data-selected:font-semibold"
                  >
                    <span className="min-w-0 flex-1 wrap-anywhere">
                      <Select.ItemText>{option.label}</Select.ItemText>
                      {option.hint && (
                        <span className="block text-sm font-normal text-muted-foreground">
                          {option.hint}
                        </span>
                      )}
                    </span>
                    <Select.ItemIndicator className="flex shrink-0 text-primary">
                      <Check
                        className="size-5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
      <FieldNote id={noteId} hint={hint} error={error} />
    </div>
  );
}
