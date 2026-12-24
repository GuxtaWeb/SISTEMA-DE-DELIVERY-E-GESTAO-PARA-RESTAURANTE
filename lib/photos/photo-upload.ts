import { NotAPhotoError, SendRefusedError } from "./photo-rules";
import type { ReducedPhoto } from "./reduce-photo";

/** O envio de uma foto, fora do React: preparar, enviar, falhar e refazer. */

export type PhotoValue = {
  path: string;
  width: number;
  height: number;
  src: string;
};

export type SendPhoto = (
  photo: ReducedPhoto,
  options: { signal: AbortSignal; onProgress: (part: number) => void },
) => Promise<PhotoValue>;

export type UploadState = {
  phase: "idle" | "preparing" | "sending" | "failed";
  /** A foto do próprio aparelho, para mostrar na hora. */
  preview: string | null;
  /** De 0 a 1. Null quando quem envia não conta. */
  progress: number | null;
  error: string | null;
  canRetry: boolean;
  /** A que a prévia mostra depois de enviada. */
  sentPath: string | null;
};

export const SEND_FAILED =
  "A foto não foi enviada. Confira a internet e tente de novo.";

export const IDLE: UploadState = {
  phase: "idle",
  preview: null,
  progress: null,
  error: null,
  canRetry: false,
  sentPath: null,
};

type Options = {
  reduce: (file: Blob) => Promise<ReducedPhoto>;
  upload: SendPhoto;
  createUrl: (file: Blob) => string;
  revokeUrl: (url: string) => void;
  onState: (state: UploadState) => void;
  onBusy: (isBusy: boolean) => void;
  onDone: (value: PhotoValue) => void;
};

export function createPhotoUpload(options: Options) {
  let state = IDLE;
  let file: Blob | null = null;
  let ready: ReducedPhoto | null = null;
  /** O envio da vez: a resposta de outro é ignorada. */
  let current: AbortController | null = null;

  function set(changes: Partial<UploadState>) {
    const wasBusy = isBusy();
    state = { ...state, ...changes };
    options.onState(state);
    if (wasBusy !== isBusy()) options.onBusy(isBusy());
  }

  const isBusy = () =>
    state.phase === "preparing" || state.phase === "sending";

  function dropPreview() {
    if (state.preview) options.revokeUrl(state.preview);
  }

  function reset() {
    current?.abort();
    current = null;
    file = ready = null;
    dropPreview();
    set(IDLE);
  }

  async function run() {
    const attempt = new AbortController();
    current = attempt;
    set({
      phase: ready ? "sending" : "preparing",
      progress: null,
      error: null,
      canRetry: false,
      sentPath: null,
    });
    try {
      if (!ready) {
        const reduced = await options.reduce(file!);
        if (current !== attempt) return;
        ready = reduced;
        set({ phase: "sending" });
      }
      const sent = await options.upload(ready, {
        signal: attempt.signal,
        onProgress: (part) => {
          if (current === attempt) {
            set({ progress: Math.min(1, Math.max(0, part)) });
          }
        },
      });
      if (current !== attempt) return;
      current = null;
      file = ready = null;
      options.onDone(sent);
      set({ phase: "idle", progress: null, sentPath: sent.path });
    } catch (error) {
      if (current !== attempt) return;
      current = null;
      const isUseless = error instanceof NotAPhotoError;
      const hasText = isUseless || error instanceof SendRefusedError;
      if (isUseless) dropPreview();
      set({
        phase: "failed",
        progress: null,
        error: hasText ? error.message : SEND_FAILED,
        canRetry: !isUseless,
        ...(isUseless && { preview: null }),
      });
    }
  }

  return {
    pick(chosen: Blob) {
      current?.abort();
      dropPreview();
      file = chosen;
      ready = null;
      set({ preview: options.createUrl(chosen) });
      void run();
    },
    retry() {
      if (state.phase === "failed" && state.canRetry) void run();
    },
    /** Desiste: fica o que havia antes. */
    cancel: reset,
    /** Solta a memória de uma prévia que já foi enviada. */
    release() {
      if (state.phase !== "idle" || !state.preview) return;
      dropPreview();
      set({ preview: null, sentPath: null });
    },
  };
}
