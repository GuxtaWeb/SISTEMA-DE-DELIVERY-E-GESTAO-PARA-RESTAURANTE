"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/*
 * Não sair sem querer com mudança não salva. Os links são segurados no clique,
 * o recarregar pelo beforeunload e o voltar por uma entrada repetida no
 * histórico: o voltar só consome a repetida, na mesma tela, e dá tempo de
 * perguntar. A Navigation API não cancela o voltar.
 */

const dirty = new Set<symbol>();
const listeners = new Set<() => void>();
type Question = { proceed: () => void; focus: Element | null };

let question: Question | null = null;
/** Depois de "Sair sem salvar", nada segura a saída até o próximo toque. */
let isReleased = false;
/** A entrada repetida está no topo do histórico. */
let sentinel: { length: number; path: string } | null = null;
/** Voltando só para tirar a repetida: o que fazer quando chegar. */
let afterDrop: Array<() => void> | null = null;
let isListening = false;

const MARK = "leaveGuard";

/**
 * Voltar outra vez com a pergunta aberta: o foco em quem está agora é o do
 * próprio diálogo, e a origem continua sendo a primeira.
 */
export function nextQuestion(
  open: Question | null,
  proceed: () => void,
  active: Element | null,
): Question {
  return { proceed, focus: open ? open.focus : active };
}

function setQuestion(next: Question | null) {
  question = next;
  listeners.forEach((listener) => listener());
}

/*
 * Pelo comprimento e pelo endereço, e não pela marca no estado: o Next troca o
 * estado da entrada quando a página é atualizada, e a marca some.
 */
function isOnSentinel() {
  return (
    sentinel !== null &&
    sentinel.length === window.history.length &&
    sentinel.path === window.location.pathname
  );
}

function arm() {
  if (afterDrop || isOnSentinel()) return;
  // Sem endereço, o Next copia os campos dele e não faz navegação nenhuma.
  window.history.pushState({ [MARK]: true }, "");
  sentinel = {
    length: window.history.length,
    path: window.location.pathname,
  };
}

/** Tira a entrada repetida antes de seguir, para o voltar não pedir dois toques. */
function dropSentinel(then?: () => void) {
  if (afterDrop) {
    if (then) afterDrop.push(then);
  } else if (isOnSentinel()) {
    afterDrop = then ? [then] : [];
    window.history.back();
  } else {
    then?.();
  }
}

function onPopState(event: PopStateEvent) {
  if (afterDrop) {
    const pending = afterDrop;
    afterDrop = null;
    sentinel = null;
    // Mesma tela: o Next não tem o que fazer.
    event.stopImmediatePropagation();
    pending.forEach((then) => then());
    if (dirty.size > 0 && !isReleased) arm();
    return;
  }
  const armed = sentinel;
  if (event.state?.[MARK]) return;
  sentinel = null;
  if (isReleased || dirty.size === 0 || !armed) return;
  // Outro endereço: já saiu (voltou duas vezes de uma). O rascunho fica na tela.
  if (armed.path !== window.location.pathname) return;

  event.stopImmediatePropagation();
  arm();
  leaveGuard.ask(() => window.history.back());
}

type Click = Pick<
  MouseEvent,
  "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "defaultPrevented"
>;

type Link = { href: string; target: string; isDownload: boolean };

/**
 * Para onde o clique levaria, se for uma saída que precisa de pergunta. Null:
 * nada se perde (aba nova, outro site, âncora ou a própria página).
 */
export function linkToGuard(
  click: Click,
  link: Link,
  here: string,
): string | null {
  if (click.defaultPrevented || click.button !== 0) return null;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) {
    return null;
  }
  if (link.isDownload || (link.target && link.target !== "_self")) return null;

  const from = new URL(here);
  const to = new URL(link.href, from);
  if (to.origin !== from.origin) return null;
  if (to.pathname === from.pathname && to.search === from.search) return null;

  return to.pathname + to.search + to.hash;
}

let navigate = (href: string) => window.location.assign(href);

function onClick(event: MouseEvent) {
  if (dirty.size === 0 || isReleased) return;
  const anchor = (event.target as Element | null)?.closest?.("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return;
  const href = linkToGuard(
    event,
    {
      href: anchor.href,
      target: anchor.target,
      isDownload: anchor.hasAttribute("download"),
    },
    window.location.href,
  );
  if (href === null) return;

  event.preventDefault();
  event.stopPropagation();
  // Pelo endereço, e não clicando de novo: o menu que tinha o link pode fechar.
  leaveGuard.ask(() => navigate(href));
}

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (!isReleased) event.preventDefault();
}

/** Mexeu na tela depois de desistir de sair: volta a segurar. */
function onTouch() {
  if (!isReleased) return;
  isReleased = false;
  if (dirty.size > 0) arm();
}

function listen() {
  if (isListening) return;
  isListening = true;
  // Em captura no window: antes do React, do Link e do roteador.
  window.addEventListener("click", onClick, true);
  window.addEventListener("popstate", onPopState, true);
  window.addEventListener("pointerdown", onTouch, true);
  window.addEventListener("keydown", onTouch, true);
}

function hold(key: symbol) {
  listen();
  isReleased = false;
  dirty.add(key);
  window.addEventListener("beforeunload", onBeforeUnload);
  arm();

  return () => {
    dirty.delete(key);
    if (dirty.size > 0) return;
    window.removeEventListener("beforeunload", onBeforeUnload);
    // Adiado: o efeito pode desligar e religar na sequência.
    setTimeout(() => {
      if (dirty.size === 0) dropSentinel();
    });
  };
}

export const leaveGuard = {
  /** Há mudança não salva em alguma tela à vista. */
  isDirty: () => dirty.size > 0,
  /** A pessoa já escolheu sair, e a tela está indo embora. */
  isLeaving: () => isReleased,
  /** Segue direto sem mudança; com ela, só depois de "Sair sem salvar". */
  ask(proceed: () => void) {
    if (typeof window === "undefined") return proceed();
    if (dirty.size === 0) return dropSentinel(proceed);
    setQuestion(nextQuestion(question, proceed, document.activeElement));
  },
  /**
   * Acabou de salvar e vai para outra tela: segue sem perguntar, mesmo antes de
   * o formulário se dar por salvo.
   */
  leaveSaved(proceed: () => void) {
    if (typeof window === "undefined") return proceed();
    isReleased = true;
    dropSentinel(proceed);
  },
};

/** Segura a saída enquanto houver mudança. A tela escondida não segura nada. */
export function useLeaveGuard(isDirty: boolean) {
  const [key] = useState(() => Symbol("guard"));

  useEffect(() => (isDirty ? hold(key) : undefined), [isDirty, key]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Montado uma vez, na moldura. */
export function LeaveGuardDialog() {
  const router = useRouter();
  const asked = useSyncExternalStore(
    subscribe,
    () => question,
    () => null,
  );
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    navigate = (href) => router.push(href);
  }, [router]);

  useEffect(() => {
    if (asked) returnTo.current = asked.focus;
  }, [asked]);

  return (
    <ConfirmDialog
      open={asked !== null}
      onOpenChange={(open) => !open && setQuestion(null)}
      title="Sair sem salvar?"
      cancelLabel="Continuar aqui"
      confirmLabel="Sair sem salvar"
      isDestructive
      onConfirm={() => {
        if (!asked) return;
        isReleased = true;
        setQuestion(null);
        dropSentinel(asked.proceed);
      }}
      // O foco volta para onde estava: no celular o toque nem sempre o dá ao link.
      finalFocus={() =>
        returnTo.current instanceof HTMLElement && returnTo.current.isConnected
          ? returnTo.current
          : true
      }
    >
      <p>O que você mudou nesta tela ainda não foi salvo.</p>
    </ConfirmDialog>
  );
}
