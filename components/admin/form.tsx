"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-frame";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import { NO_ANSWER, NO_ANSWER_NEW } from "@/lib/panel/save";
import { createUploadGroup } from "@/lib/photos/upload-group";
import styles from "./form.module.css";
import { leaveGuard, useLeaveGuard } from "./leave-guard";
import { UploadsContext } from "./uploads-context";

/** Uma parte do cadastro, com título. */
export function FormCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="rounded-lg border bg-card p-[min(1rem,5vw)] text-card-foreground"
    >
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      {description && (
        <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
          {description}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  );
}

/** Outra aba: carrega de novo o que está salvo, e o digitado continua nesta. */
export function CheckLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      className="inline-flex min-h-11 items-center rounded-md text-sm font-semibold underline underline-offset-4 focus-visible:outline-2"
    >
      {children}
    </a>
  );
}

type Props = {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isDirty: boolean;
  isSaving: boolean;
  error?: string | null;
  /** Onde conferir se o cadastro novo já foi criado. */
  listHref?: string;
  saveLabel?: string;
  /** Volta ao que estava salvo: em "Descartar" e em "Sair sem salvar". */
  onDiscard?: () => void;
  children: ReactNode;
};

/** O cadastro inteiro: campos, barra de salvar presa no pé e proteção de saída. */
export function PanelForm({
  onSubmit,
  isDirty,
  isSaving,
  error,
  listHref,
  saveLabel = "Salvar",
  onDiscard,
  children,
}: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const save = useRef<HTMLButtonElement>(null);
  const isTyping = useRef(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploads] = useState(() => createUploadGroup(setIsUploading));
  // Foto a caminho também é mudança, mesmo antes de o formulário saber dela.
  const isChanged = isDirty || isUploading;
  // Sem resposta, "Não salvo" afirmaria o que não se sabe.
  const isUnsure = error === NO_ANSWER || error === NO_ANSWER_NEW;
  useLeaveGuard(isChanged);

  function discard() {
    uploads.cancelAll();
    onDiscard?.();
  }

  // O Next guarda a tela de que se sai: na volta, o descartado reapareceria. Só
  // ao esconder, para nada se perder se a saída falhar.
  useCloseOnHide(() => {
    if (leaveGuard.isLeaving()) discard();
  });

  /**
   * O navegador acha que o campo atrás da barra está à vista. Espera um quadro,
   * para o teclado ou a rolagem dele já terem acontecido.
   */
  function reveal(field: Element) {
    // Toque em botão não conta: a página pularia debaixo do dedo.
    // O Safari não dá `:focus-visible` ao rádio escolhido pelas setas.
    if (!field.matches(":focus-visible") && !isTyping.current) return;
    // O rádio e a chave são um ponto dentro do cartão: o que se vê é ele.
    const target = field.closest("label") ?? field;
    requestAnimationFrame(() => {
      const top = bar.current?.getBoundingClientRect().top;
      if (top === undefined) return;
      if (target.getBoundingClientRect().bottom > top - 8) {
        target.scrollIntoView({ block: "nearest" });
      }
    });
  }

  return (
    <form
      noValidate
      // Enviado antes do JavaScript carregar, nada do que se digitou vai ao endereço.
      method="post"
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (!isSaving) onSubmit(event);
      }}
    >
      <div
        className={styles.content}
        onKeyDownCapture={() => (isTyping.current = true)}
        onPointerDownCapture={() => (isTyping.current = false)}
        onFocus={(event) => reveal(event.target)}
        // O texto que cresce desce para trás da barra enquanto se escreve.
        onInput={(event) => reveal(event.target as Element)}
      >
        <UploadsContext value={uploads}>{children}</UploadsContext>
      </div>
      <div ref={bar} data-save-bar className={styles.bar}>
        <div role="alert">
          {error && (
            <div className="mx-auto mb-2 max-w-[40.5rem]">
              <FieldError>{error}</FieldError>
              {listHref && error === NO_ANSWER_NEW && (
                <CheckLink href={listHref}>Abrir a lista em outra aba</CheckLink>
              )}
            </div>
          )}
        </div>
        <div className={styles.row}>
          {isChanged && !isUnsure && (
            <p className={styles.status}>Não salvo</p>
          )}
          {isChanged && onDiscard && (
            <Button
              variant="ghost"
              size="lg"
              className={`${wrap.button} aria-disabled:opacity-50`}
              aria-disabled={isSaving || undefined}
              onClick={() => {
                if (isSaving) return;
                // Este botão some: o foco passa ao de salvar.
                save.current?.focus();
                discard();
              }}
            >
              Descartar
            </Button>
          )}
          <Button
            ref={save}
            type="submit"
            size="lg"
            className={`${wrap.button} ${styles.save} aria-disabled:opacity-60`}
            aria-disabled={isSaving || undefined}
          >
            {isSaving ? "Salvando…" : saveLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
