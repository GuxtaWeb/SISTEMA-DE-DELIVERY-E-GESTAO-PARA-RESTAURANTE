"use client";

import { Toast } from "@base-ui/react/toast";
import { CircleAlert, CircleCheck, RotateCcw, X } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { buttonVariants } from "./button";
import { noticeRoom, noticeTop } from "./notice-top";
import wrap from "./wrap.module.css";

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
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);

  return (
    <Toast.Provider toastManager={manager} timeout={5000} limit={3}>
      <Toast.Portal>
        {/*
         * No alto, abaixo do cabeçalho: embaixo mora a barra de salvar. Abaixo
         * de 50 no z: diálogo aberto fica por cima do aviso.
         */}
        <Toast.Viewport
          ref={setViewport}
          aria-label="Avisos"
          className="fixed right-3 left-3 z-40 mx-auto flex max-w-md flex-col gap-2 outline-none sm:left-auto sm:mx-0 sm:w-96"
        >
          <List viewport={viewport} />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

/**
 * Mede o que está em cima (data-above-notices): cabeçalho e faixas mudam de
 * altura com o menu, o título e o tamanho da letra. Embaixo, para antes da
 * barra de salvar (data-save-bar). A tela escondida pelo
 * Activity não tem caixa, e não conta.
 */
function useBelowHeader(viewport: HTMLElement | null, isShown: boolean) {
  useLayoutEffect(() => {
    if (!viewport || !isShown) return;
    let frame = 0;
    let last = "";
    function place() {
      frame = 0;
      const boxes = (selector: string) =>
        [...document.querySelectorAll(selector)]
          .filter((element) => element.getClientRects().length)
          .map((element) => element.getBoundingClientRect());
      const below = noticeTop(
        boxes("[data-above-notices]").map(({ bottom }) => bottom),
        window.innerHeight,
      );
      const room = noticeRoom(
        below,
        window.innerHeight,
        boxes("[data-save-bar]"),
        parseFloat(getComputedStyle(document.documentElement).fontSize),
      );
      // Sem espaço para a pilha inteira, rola em vez de cobrir.
      const isTall = viewport!.scrollHeight > room;
      const top = `max(${below}px, env(safe-area-inset-top) + 0.5rem)`;
      const next = `${top} ${isTall ? room : ""}`;
      // Só quando muda: escrever o mesmo dispararia o observador à toa.
      if (next === last) return;
      last = next;
      // Uma a uma: o Base UI também escreve no style daqui.
      Object.assign(viewport!.style, {
        top,
        maxHeight: isTall ? `${room}px` : "",
        overflowY: isTall ? "auto" : "",
      });
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(place);
    };

    place();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ["style", "class"],
    });
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [viewport, isShown]);
}

function List({ viewport }: { viewport: HTMLElement | null }) {
  const { toasts } = Toast.useToastManager();
  useBelowHeader(viewport, toasts.length > 0);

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
        {/* Ação embaixo, na largura toda: ao lado, a letra grande a espremia. */}
        <Toast.Content className="flex flex-wrap items-start gap-x-2.5 py-1.5 pr-1.5 pl-3">
          <Icon
            className={`mt-3.5 size-5 shrink-0 max-[16rem]:hidden ${hasFailed ? "text-destructive" : "text-primary"}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Toast.Title className="m-0 min-w-0 flex-1 py-3 text-base font-semibold text-pretty wrap-anywhere" />
          <Toast.Close
            aria-label="Dispensar aviso"
            className={buttonVariants({
              variant: "ghost",
              size: "icon-lg",
              className: wrap.icon,
            })}
          >
            <X strokeWidth={1.75} aria-hidden="true" />
          </Toast.Close>
          {toast.actionProps && (
            <div className="mb-1.5 basis-full pl-7.5 max-[16rem]:pl-0">
              <Toast.Action
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: wrap.button,
                })}
              >
                <RotateCcw strokeWidth={1.75} aria-hidden="true" />
                Tentar de novo
              </Toast.Action>
            </div>
          )}
        </Toast.Content>
      </Toast.Root>
    );
  });
}
