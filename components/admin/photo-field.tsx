"use client";

import { ImagePlus, RotateCcw, Trash2, X } from "lucide-react";
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { Button } from "@/components/ui/button";
import { FieldNote, FieldError, useFieldIds } from "@/components/ui/field-frame";
import wrap from "@/components/ui/wrap.module.css";
import {
  createPhotoUpload,
  IDLE,
  type PhotoValue,
  type SendPhoto,
} from "@/lib/photos/photo-upload";
import { reducePhoto } from "@/lib/photos/reduce-photo";
import { announce } from "@/lib/utils/announce";
import styles from "./photo-field.module.css";
import { UploadsContext } from "./uploads-context";

export type { PhotoValue };

type Props = {
  label: string;
  hint?: string;
  error?: string;
  value: PhotoValue | null;
  onChange: (value: PhotoValue | null) => void;
  upload: SendPhoto;
  /** Para o formulário não salvar no meio do envio. */
  onBusyChange?: (isBusy: boolean) => void;
  shape?: "square" | "wide" | "logo";
  ref?: Ref<HTMLButtonElement>;
};

/** A foto de um cadastro: prévia na hora, andamento, trocar e remover. */
export function PhotoField({
  label,
  hint,
  error,
  value,
  onChange,
  upload,
  onBusyChange,
  shape = "square",
  ref,
}: Props) {
  const { id, labelId, noteId, describedBy } = useFieldIds({ hint, error });
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement | null>(null);
  const latest = useRef({ upload, onChange, onBusyChange });
  const [state, setState] = useState(IDLE);
  const senderRef = useRef<ReturnType<typeof createPhotoUpload>>(null);

  // Fora de um PanelForm não há grupo, e o campo se basta.
  const uploads = useContext(UploadsContext);

  /** Criado no primeiro uso: os retornos leem sempre as funções de agora. */
  const sender = useCallback(() => {
    if (senderRef.current) return senderRef.current;
    const created = createPhotoUpload({
      reduce: (file) => reducePhoto(file),
      upload: (photo, options) => latest.current.upload(photo, options),
      createUrl: (file) => URL.createObjectURL(file),
      revokeUrl: (url) => URL.revokeObjectURL(url),
      onState: setState,
      onBusy: (isBusy) => {
        member?.setBusy(isBusy);
        latest.current.onBusyChange?.(isBusy);
      },
      onDone: (sent) => {
        latest.current.onChange(sent);
        announce("Foto enviada.");
      },
    });
    const member = uploads?.join(created.cancel);
    return (senderRef.current = created);
  }, [uploads]);

  useLayoutEffect(() => {
    latest.current = { upload, onChange, onBusyChange };
  });

  // O envio continua com a tela escondida; só a prévia já enviada é solta.
  useEffect(() => () => senderRef.current?.release(), []);

  /**
   * Cancelar, remover e tentar de novo somem depois de usados: o foco passa ao
   * botão de escolher, que fica.
   */
  const keepFocus = useCallback((node: HTMLButtonElement | null) => {
    return () => {
      if (node && document.activeElement === node) choose.current?.focus();
    };
  }, []);

  const isBusy = state.phase === "preparing" || state.phase === "sending";
  const isLocal =
    state.preview !== null &&
    (state.phase !== "idle" || state.sentPath === value?.path);
  const src = isLocal ? state.preview : value?.src;
  const percent =
    state.progress === null ? null : Math.round(state.progress * 100);

  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1.5 font-semibold">
        {label}
      </p>
      <div
        className={styles.frame}
        data-shape={shape}
        data-invalid={error !== undefined || undefined}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- prévia local
          <img src={src} alt={`Foto: ${label}`} className={styles.photo} />
        ) : (
          <span className="flex flex-col items-center gap-1 text-sm">
            <ImagePlus
              className="size-8"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Sem foto
          </span>
        )}
      </div>

      {isBusy && (
        <div className="mt-2 max-w-96">
          <p className="mb-1 text-sm font-semibold tabular-nums">
            {state.phase === "preparing"
              ? "Preparando a foto…"
              : percent === null
                ? "Enviando a foto…"
                : `Enviando a foto: ${percent}%`}
          </p>
          <div
            role="progressbar"
            aria-label={`Envio de ${label}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent ?? undefined}
            className={styles.track}
          >
            <div
              className={styles.bar}
              data-unknown={percent === null || undefined}
              style={percent === null ? undefined : { width: `${percent}%` }}
            />
          </div>
        </div>
      )}
      <div role="alert">
        {state.error && (
          <div className="mt-2">
            <FieldError>{state.error}</FieldError>
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        {state.canRetry && (
          <Button
            ref={keepFocus}
            size="lg"
            className={wrap.button}
            onClick={() => {
              choose.current?.focus();
              sender().retry();
            }}
          >
            <RotateCcw strokeWidth={1.75} aria-hidden="true" />
            Tentar de novo
          </Button>
        )}
        <Button
          id={id}
          ref={(node) => {
            choose.current = node;
            if (typeof ref === "function") return ref(node);
            if (ref) ref.current = node;
          }}
          variant="outline"
          size="lg"
          className={wrap.button}
          aria-describedby={[labelId, describedBy].filter(Boolean).join(" ")}
          onClick={() => input.current?.click()}
        >
          <ImagePlus strokeWidth={1.75} aria-hidden="true" />
          {value || isBusy ? "Trocar foto" : "Escolher foto"}
        </Button>
        {state.phase !== "idle" && (
          <Button
            ref={keepFocus}
            variant="ghost"
            size="lg"
            className={wrap.button}
            onClick={() => {
              choose.current?.focus();
              sender().cancel();
              announce("Envio cancelado.");
            }}
          >
            <X strokeWidth={1.75} aria-hidden="true" />
            Cancelar
          </Button>
        )}
        {state.phase === "idle" && value && (
          <Button
            ref={keepFocus}
            variant="ghost"
            size="lg"
            className={`${wrap.button} text-destructive`}
            onClick={() => {
              choose.current?.focus();
              sender().cancel();
              onChange(null);
              announce("Foto removida.");
            }}
          >
            <Trash2 strokeWidth={1.75} aria-hidden="true" />
            Remover
          </Button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Vazio de novo: escolher o mesmo arquivo tem de avisar outra vez.
          event.target.value = "";
          if (file) sender().pick(file);
        }}
      />
      <FieldNote id={noteId} hint={hint} error={error} />
    </div>
  );
}
