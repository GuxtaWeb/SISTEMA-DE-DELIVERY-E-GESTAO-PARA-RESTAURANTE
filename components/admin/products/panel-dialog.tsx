"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Tela cheia no celular, caixa no meio da tela do tablet em diante. */
export function PanelDialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  /** Pediu para sair: quem usa decide se fecha. */
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  // Sem fechar no toque de fora: a pergunta de sair da tela também é "fora".
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => !next && onClose()}
      disablePointerDismissal
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/55" />
        <Dialog.Popup className="fixed inset-0 z-50 flex scroll-pb-40 flex-col overflow-y-auto overscroll-contain bg-popover text-popover-foreground shadow-xl forced-colors:border sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[calc(100dvh-1.5rem)] sm:w-[min(36rem,calc(100vw-1.5rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg">
          <div className="flex items-start justify-between gap-2 p-[min(1rem,4vw)] pb-0">
            <Dialog.Title className="min-w-0 pt-2 text-xl font-semibold text-pretty wrap-anywhere">
              {title}
            </Dialog.Title>
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="Fechar"
              onClick={onClose}
            >
              <X strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
