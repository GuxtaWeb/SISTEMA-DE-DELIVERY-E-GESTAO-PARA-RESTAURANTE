"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useRef, type ComponentProps, type ReactNode } from "react";
import { Button } from "./button";
import { FieldError } from "./field-frame";
import { useCloseOnHide } from "./use-close-on-hide";
import wrap from "./wrap.module.css";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** O que acontece com o que depende daquilo. */
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  isDestructive?: boolean;
  isBusy?: boolean;
  busyLabel?: string;
  error?: string | null;
  onConfirm: () => void;
  finalFocus?: ComponentProps<typeof AlertDialog.Popup>["finalFocus"];
};

/** Pergunta antes do que não se desfaz. Quem fecha depois de confirmar é o pai. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  children,
  confirmLabel,
  cancelLabel,
  isDestructive,
  isBusy,
  busyLabel,
  error,
  onConfirm,
  finalFocus,
}: Props) {
  const keepRef = useRef<HTMLButtonElement>(null);
  useCloseOnHide(() => onOpenChange(false));

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && isBusy) return;
        onOpenChange(next);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-foreground/55" />
        <AlertDialog.Popup
          initialFocus={keepRef}
          finalFocus={finalFocus}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-1.5rem)] w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg bg-popover p-5 text-popover-foreground shadow-xl forced-colors:border"
        >
          <AlertDialog.Title className="text-xl font-semibold text-pretty wrap-anywhere">
            {title}
          </AlertDialog.Title>
          {children && (
            <AlertDialog.Description
              render={<div />}
              className="mt-2 flex flex-col gap-3 text-pretty wrap-anywhere"
            >
              {children}
            </AlertDialog.Description>
          )}
          <div role="alert">
            {error && (
              <div className="mt-3">
                <FieldError>{error}</FieldError>
              </div>
            )}
          </div>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Close
              ref={keepRef}
              aria-disabled={isBusy || undefined}
              render={
                <Button
                  variant="outline"
                  size="lg"
                  className={`${wrap.button} aria-disabled:opacity-50`}
                />
              }
            >
              {cancelLabel}
            </AlertDialog.Close>
            <Button
              variant={isDestructive ? "destructive" : "default"}
              size="lg"
              className={`${wrap.button} aria-disabled:opacity-60`}
              aria-disabled={isBusy || undefined}
              onClick={() => {
                if (!isBusy) onConfirm();
              }}
            >
              {isBusy ? (busyLabel ?? confirmLabel) : confirmLabel}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
