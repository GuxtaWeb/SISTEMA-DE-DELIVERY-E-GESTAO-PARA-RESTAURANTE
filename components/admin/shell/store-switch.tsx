"use client";

import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useOrders } from "@/components/admin/orders/orders-source";
import { FieldError } from "@/components/ui/field-frame";
import { notify } from "@/components/ui/notices";
import { useMinute } from "@/hooks/use-minute";
import { NO_ANSWER } from "@/lib/panel/save";
import { setupHref, showSetup } from "@/lib/panel/setup-spot";
import { describeSwitch } from "@/lib/restaurant/hours-text";
import type { OperationMode } from "@/types/restaurant";

/** As três escolhas, ditas como o dono fala. */
const CHOICES: { mode: OperationMode; label: string; hint: string }[] = [
  {
    mode: "schedule",
    label: "Seguir os horários",
    hint: "Abre e fecha sozinho, nos horários cadastrados",
  },
  {
    mode: "open",
    label: "Abrir agora",
    hint: "Fica aberto até você fechar, mesmo fora do horário",
  },
  {
    mode: "closed",
    label: "Fechar agora",
    hint: "Ninguém consegue pedir até você abrir",
  },
];

/** Aberto ou fechado, sempre à vista, e o toque que muda. */
export function StoreSwitch({ className = "" }: { className?: string }) {
  const { operation, changeMode } = useOrders();
  const now = useMinute();
  const pathname = usePathname();
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState<OperationMode | null>(null);
  const [failure, setFailure] = useState<{
    error: string;
    /** É cadastro faltando, e não gravação que falhou. */
    needsSetup: boolean;
  } | null>(null);
  // O "Tentar de novo" do aviso guarda a função de outro desenho.
  const isBusy = useRef(false);
  const isShown = useRef(false);
  useLayoutEffect(() => {
    isShown.current = openedAt !== null;
  }, [openedAt]);
  // Fecha ao trocar de tela, também pelo voltar.
  if (openedAt !== null && openedAt !== pathname) setOpenedAt(null);

  if (!operation) return null;
  // Até o navegador assumir, só o lugar: a hora é a do aparelho.
  if (!now) return <div className={`min-h-11 shrink-0 ${className}`} />;
  const status = describeSwitch(operation, now);

  async function choose(mode: OperationMode) {
    if (isBusy.current) return;
    isBusy.current = true;
    setSaving(mode);
    setFailure(null);
    const result = await changeMode(mode);
    isBusy.current = false;
    setSaving(null);
    const { label } = CHOICES.find((choice) => choice.mode === mode)!;
    if (result.ok) {
      setOpenedAt(null);
      notify.saved(`Salvo: ${label}`);
      return;
    }
    const needsSetup = result.field === "setup";
    setFailure({ error: result.error, needsSetup });
    if (needsSetup) {
      // Fechou antes da resposta: sem o aviso, a recusa passaria em branco.
      if (!isShown.current) notify.failed(result.error);
    } else {
      const lead = result.error === NO_ANSWER ? "Sem resposta" : "Não salvou";
      notify.failed(`${lead}: ${label}`, {
        onRetry: () => void choose(mode),
      });
    }
  }

  return (
    <Popover.Root
      open={openedAt !== null}
      onOpenChange={(open) => {
        setOpenedAt(open ? pathname : null);
        // O cadastro pode ter mudado desde a recusa.
        if (open && failure?.needsSetup) setFailure(null);
      }}
    >
      <Popover.Trigger
        className={`flex min-h-11 w-full shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-1 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 ${className}`}
      >
        <SwitchStatus {...status} />
        <ChevronDown
          className="size-5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className="z-50"
        >
          <Popover.Popup
            data-switch-popup
            aria-label="Abrir ou fechar a loja"
            className="max-h-[var(--available-height)] w-80 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-input bg-popover p-2 text-popover-foreground shadow-lg"
          >
            <SwitchChoices
              current={operation.mode}
              saving={saving}
              error={failure?.error ?? null}
              onSeeMissing={
                failure?.needsSetup ? () => setOpenedAt(null) : undefined
              }
              onChoose={(mode) => {
                if (mode === operation.mode) setOpenedAt(null);
                else void choose(mode);
              }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** A situação: cheio ou vazado no ponto, e sempre por escrito. */
export function SwitchStatus({
  isOpen,
  title,
  detail,
}: {
  isOpen: boolean;
  title: string;
  detail: string | null;
}) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <span
        aria-hidden="true"
        className={`size-3 shrink-0 rounded-full border-2 ${isOpen ? "border-[#1c6b38] bg-[#1c6b38]" : "border-destructive"}`}
      />
      <span className="min-w-0 text-sm leading-tight text-pretty wrap-anywhere">
        <span className="block font-bold">{title}</span>
        {detail && (
          <span className="block text-muted-foreground">{detail}</span>
        )}
      </span>
      <span className="sr-only">. Abrir ou fechar a loja</span>
    </span>
  );
}

type Edges = { top: number; bottom: number };

/** Quanto descer para ver o bloco inteiro; se não couber, o começo dele. */
export function scrollToReveal(block: Edges, view: Edges): number {
  const hidden = block.bottom - view.bottom;
  return Math.max(0, Math.min(hidden, block.top - view.top));
}

export function SwitchChoices({
  current,
  saving,
  error,
  onSeeMissing,
  onChoose,
}: {
  current: OperationMode;
  saving: OperationMode | null;
  /** O motivo de não ter mudado aparece junto das escolhas. */
  error: string | null;
  /** Falta cadastro: o link para a lista do início, que fecha isto ao ir. */
  onSeeMissing?: () => void;
  onChoose: (mode: OperationMode) => void;
}) {
  const router = useRouter();
  const reason = useRef<HTMLDivElement>(null);
  const lastError = useRef(error);

  // Com a letra grande, o motivo nasce abaixo do que se vê. Só o motivo novo
  // rola: quem reabre isto começa pelas escolhas.
  useEffect(() => {
    if (error && error !== lastError.current) {
      const popup = reason.current?.closest("[data-switch-popup]");
      if (reason.current && popup) {
        // Não é scrollIntoView: ele também rolaria a página atrás.
        popup.scrollTop += scrollToReveal(
          reason.current.getBoundingClientRect(),
          popup.getBoundingClientRect(),
        );
      }
    }
    lastError.current = error;
  }, [error]);

  return (
    <>
      <ul className="flex flex-col gap-1">
        {CHOICES.map(({ mode, label, hint }) => {
          const isCurrent = mode === current;
          return (
            <li key={mode}>
              <button
                type="button"
                aria-pressed={isCurrent}
                aria-disabled={saving !== null || undefined}
                onClick={() => {
                  if (saving === null) onChoose(mode);
                }}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border border-transparent px-3 py-2 text-left wrap-anywhere hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 aria-disabled:cursor-default aria-pressed:border-input aria-pressed:bg-muted"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-sm text-pretty text-muted-foreground">
                    {saving === mode ? "Salvando…" : hint}
                  </span>
                </span>
                <span className="flex size-5 shrink-0 text-primary">
                  {saving === mode ? (
                    <LoaderCircle
                      className="size-5 motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    isCurrent && (
                      <Check
                        className="size-5"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div role="alert">
        {error && (
          <div ref={reason} className="px-3 py-2">
            <FieldError>{error}</FieldError>
            {onSeeMissing && (
              <Link
                href={setupHref}
                onClick={onSeeMissing}
                onNavigate={(event) => {
                  if (!showSetup()) return;
                  // A lista já está na tela: basta ir até ela e atualizá-la.
                  event.preventDefault();
                  router.refresh();
                }}
                className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 focus-visible:outline-2"
              >
                Ver o que falta
              </Link>
            )}
          </div>
        )}
      </div>
    </>
  );
}
