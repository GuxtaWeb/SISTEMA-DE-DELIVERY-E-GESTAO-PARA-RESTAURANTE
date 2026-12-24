"use client";

import { Toast } from "@base-ui/react/toast";
import { CircleAlert, CircleCheck, RotateCcw, X } from "lucide-react";
import { buttonVariants } from "./button";

const manager = Toast.createToastManager();

/** O aviso curto de "salvou" ou "não salvou", de qualquer lugar do navegador. */
export const notify = {
  saved(text: string) {
    manager.add({ id: `saved:${text}`, type: "saved", title: text });
  },
  /** Fica até a pessoa dispensar. */
  failed(text: string, { onRetry }: { onRetry?: () => void } = {}) {
    const id = `failed:${text}`;
    manager.add({
      id,
      type: "failed",
      title: text,
      timeout: 0,
      priority: "high",
      actionProps: onRetry && {
        onClick: () => {
          manager.close(id);
          onRetry();
        },
      },
    });
  },
};

/** Montado uma vez, na moldura. */
export function Notices() {
  return (
    <Toast.Provider toastManager={manager} timeout={5000} limit={3}>
      <Toast.Portal>
        {/* No alto, abaixo do cabeçalho: embaixo mora a barra de salvar. */}
        <Toast.Viewport
          aria-label="Avisos"
          className="fixed top-[calc(env(safe-area-inset-top)+7rem)] right-3 left-3 z-60 mx-auto flex max-w-md flex-col gap-2 outline-none sm:left-auto sm:mx-0 sm:w-96 lg:top-16"
        >
          <List />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function List() {
  const { toasts } = Toast.useToastManager();

  return toasts.map((toast) => {
    const hasFailed = toast.type === "failed";
    const Icon = hasFailed ? CircleAlert : CircleCheck;

    return (
      <Toast.Root
        key={toast.id}
        toast={toast}
        swipeDirection={["up", "right"]}
        className={`animate-roll [transform:translate(var(--toast-swipe-movement-x),var(--toast-swipe-movement-y))] rounded-lg border bg-popover text-popover-foreground shadow-lg data-ending-style:opacity-0 data-limited:hidden ${hasFailed ? "border-destructive" : "border-input"}`}
      >
        <Toast.Content className="flex items-start gap-2.5 py-1.5 pr-1.5 pl-3">
          <Icon
            className={`mt-3.5 size-5 shrink-0 ${hasFailed ? "text-destructive" : "text-primary"}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1 py-3">
            <Toast.Title className="m-0 text-base font-semibold text-pretty wrap-anywhere" />
            {toast.actionProps && (
              <Toast.Action
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "mt-2",
                })}
              >
                <RotateCcw strokeWidth={1.75} aria-hidden="true" />
                Tentar de novo
              </Toast.Action>
            )}
          </div>
          <Toast.Close
            aria-label="Dispensar aviso"
            className={buttonVariants({ variant: "ghost", size: "icon-lg" })}
          >
            <X strokeWidth={1.75} aria-hidden="true" />
          </Toast.Close>
        </Toast.Content>
      </Toast.Root>
    );
  });
}
