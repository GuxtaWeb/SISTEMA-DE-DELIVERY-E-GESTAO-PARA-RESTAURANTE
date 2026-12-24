import { describe, expect, test, vi } from "vitest";
import {
  NOT_A_PHOTO,
  NotAPhotoError,
  SendRefusedError,
} from "./photo-rules";
import {
  createPhotoUpload,
  SEND_FAILED,
  type PhotoValue,
  type UploadState,
} from "./photo-upload";

const reduced = (name: string) => ({
  blob: new Blob([name]),
  width: 10,
  height: 20,
  type: "image/webp",
});
const value = (path: string): PhotoValue => ({
  path,
  width: 10,
  height: 20,
  src: `/${path}`,
});

type Send = {
  signal: AbortSignal;
  onProgress: (part: number) => void;
  resolve: (value: PhotoValue) => void;
  reject: (error: Error) => void;
};

function setup(reduce = vi.fn(async (file: Blob) => reduced(await file.text()))) {
  const sends: Send[] = [];
  const done = vi.fn();
  const revoked: string[] = [];
  const busy: boolean[] = [];
  let state!: UploadState;
  let count = 0;
  const upload = createPhotoUpload({
    reduce,
    upload: (_, { signal, onProgress }) =>
      new Promise((resolve, reject) =>
        sends.push({ signal, onProgress, resolve, reject }),
      ),
    createUrl: () => `blob:${++count}`,
    revokeUrl: (url) => revoked.push(url),
    onState: (next) => (state = next),
    onBusy: (isBusy) => busy.push(isBusy),
    onDone: done,
  });
  return { upload, sends, done, revoked, busy, reduce, state: () => state };
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("envio de foto", () => {
  test("mostra a prévia na hora, o andamento e entrega o resultado", async () => {
    const { upload, sends, done, busy, state } = setup();
    upload.pick(new Blob(["a"]));
    expect(state()).toMatchObject({ phase: "preparing", preview: "blob:1" });
    await settle();
    expect(state()).toMatchObject({ phase: "sending", progress: null });
    sends[0].onProgress(0.5);
    expect(state().progress).toBe(0.5);
    sends[0].resolve(value("produtos/a.webp"));
    await settle();
    expect(done).toHaveBeenCalledWith(value("produtos/a.webp"));
    expect(state()).toMatchObject({
      phase: "idle",
      preview: "blob:1",
      sentPath: "produtos/a.webp",
    });
    expect(busy).toEqual([true, false]);
  });

  test("a resposta do envio antigo não vence a do novo", async () => {
    const { upload, sends, done, revoked, state } = setup();
    upload.pick(new Blob(["a"]));
    await settle();
    upload.pick(new Blob(["b"]));
    await settle();
    expect(sends[0].signal.aborted).toBe(true);
    expect(revoked).toEqual(["blob:1"]);
    sends[1].resolve(value("novo"));
    await settle();
    sends[0].onProgress(0.1);
    sends[0].resolve(value("antigo"));
    await settle();
    expect(done.mock.calls).toEqual([[value("novo")]]);
    expect(state()).toMatchObject({ phase: "idle", sentPath: "novo" });
  });

  test("falha e tenta de novo sem escolher nem reduzir outra vez", async () => {
    const { upload, sends, done, reduce, state } = setup();
    upload.pick(new Blob(["a"]));
    await settle();
    sends[0].reject(new Error("rede"));
    await settle();
    expect(state()).toMatchObject({
      phase: "failed",
      error: SEND_FAILED,
      canRetry: true,
      preview: "blob:1",
    });
    upload.retry();
    await settle();
    sends[1].resolve(value("a"));
    await settle();
    expect(reduce).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(value("a"));
  });

  test("a recusa do servidor aparece com o texto dele e deixa tentar de novo", async () => {
    const { upload, sends, state } = setup();
    upload.pick(new Blob(["a"]));
    await settle();
    sends[0].reject(new SendRefusedError("Sua entrada venceu."));
    await settle();
    expect(state()).toMatchObject({
      phase: "failed",
      error: "Sua entrada venceu.",
      canRetry: true,
      preview: "blob:1",
    });
  });

  test("arquivo que não é foto não oferece tentar de novo nem deixa prévia", async () => {
    const { upload, sends, revoked, state } = setup(
      vi.fn(async () => {
        throw new NotAPhotoError();
      }),
    );
    upload.pick(new Blob(["pdf"]));
    await settle();
    expect(sends).toHaveLength(0);
    expect(revoked).toEqual(["blob:1"]);
    expect(state()).toMatchObject({
      phase: "failed",
      error: NOT_A_PHOTO,
      canRetry: false,
      preview: null,
    });
  });

  test("cancelar aborta e volta ao que era, mesmo se a resposta chegar", async () => {
    const { upload, sends, done, busy, state } = setup();
    upload.pick(new Blob(["a"]));
    await settle();
    upload.cancel();
    expect(sends[0].signal.aborted).toBe(true);
    sends[0].resolve(value("a"));
    await settle();
    expect(done).not.toHaveBeenCalled();
    expect(state()).toMatchObject({ phase: "idle", preview: null });
    expect(busy).toEqual([true, false]);
  });

  test("ao esconder a tela, solta a prévia já enviada, e não a que está indo", async () => {
    const { upload, sends, revoked, state } = setup();
    upload.pick(new Blob(["a"]));
    await settle();
    upload.release();
    expect(revoked).toEqual([]);
    sends[0].resolve(value("a"));
    await settle();
    upload.release();
    expect(revoked).toEqual(["blob:1"]);
    expect(state().preview).toBeNull();
  });
});
