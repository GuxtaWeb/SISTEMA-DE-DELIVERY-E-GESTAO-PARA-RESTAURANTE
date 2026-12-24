import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SAVE_FAILED, SESSION_EXPIRED } from "@/lib/panel/save";
import { NOT_A_PHOTO, NotAPhotoError, SendRefusedError } from "./photo-rules";
import { PHOTO_TOO_BIG, sendPhotoTo } from "./send-photo";

const fake = vi.hoisted(() => ({ signPhoto: vi.fn() }));
vi.mock("@/app/admin/(painel)/photo-actions", () => fake);

const signed = {
  path: "produtos/a.webp",
  uploadUrl: "http://banco/upload/a?token=t",
  src: "http://banco/a.webp",
};
const photo = {
  blob: new Blob(["x"], { type: "image/webp" }),
  width: 10,
  height: 20,
  type: "image/webp",
};

class FakeRequest {
  static last: FakeRequest | null = null;
  upload: { onprogress?: (event: object) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  status = 0;
  responseText = "";
  method = "";
  url = "";
  headers: Record<string, string> = {};
  body!: FormData;
  open(method: string, url: string) {
    Object.assign(this, { method, url });
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: FormData) {
    this.body = body;
    FakeRequest.last = this;
  }
  abort() {
    this.onabort?.();
  }
  answer(status: number, responseText = "{}") {
    Object.assign(this, { status, responseText });
    this.onload!();
  }
}

const onProgress = vi.fn();
const control = () => new AbortController();

/** Começa o envio e espera o pedido sair. */
async function start(abort = control()) {
  const sent = sendPhotoTo("produtos")(photo, {
    signal: abort.signal,
    onProgress,
  });
  sent.catch(() => {});
  await vi.waitFor(() => expect(FakeRequest.last).not.toBeNull());
  return { sent, request: FakeRequest.last!, abort };
}

beforeEach(() => {
  vi.stubGlobal("XMLHttpRequest", FakeRequest);
  FakeRequest.last = null;
  fake.signPhoto.mockReset().mockResolvedValue({ ok: true, data: signed });
  onProgress.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

test("assina, envia com o mesmo corpo do supabase-js e conta o andamento", async () => {
  const { sent, request } = await start();

  expect(fake.signPhoto).toHaveBeenCalledWith("produtos", "image/webp");
  expect(request).toMatchObject({ method: "PUT", url: signed.uploadUrl });
  expect(request.headers).toEqual({ "x-upsert": "false" });
  expect([...request.body.keys()]).toEqual(["cacheControl", ""]);
  expect(request.body.get("cacheControl")).toBe("31536000");
  expect((request.body.get("") as Blob).type).toBe("image/webp");
  request.upload.onprogress!({ lengthComputable: true, loaded: 1, total: 4 });
  request.upload.onprogress!({ lengthComputable: false, loaded: 2, total: 0 });
  expect(onProgress.mock.calls).toEqual([[0.25]]);

  request.answer(200);
  await expect(sent).resolves.toEqual({
    path: signed.path,
    width: 10,
    height: 20,
    src: signed.src,
  });
});

test("o envio de cada pasta é sempre a mesma função", () => {
  expect(sendPhotoTo("banner")).toBe(sendPhotoTo("banner"));
  expect(sendPhotoTo("banner")).not.toBe(sendPhotoTo("marca"));
});

describe("o que dá errado", () => {
  const send = (abort = control()) =>
    sendPhotoTo("produtos")(photo, { signal: abort.signal, onProgress });

  test("a recusa do servidor chega com o texto dele", async () => {
    fake.signPhoto.mockResolvedValue({ ok: false, error: SESSION_EXPIRED });

    const error = await send().catch((e: Error) => e);

    expect(error).toBeInstanceOf(SendRefusedError);
    expect(error).toHaveProperty("message", SESSION_EXPIRED);
    expect(FakeRequest.last).toBeNull();
  });

  test.each([
    ["falha do servidor ao assinar", { ok: false, error: SAVE_FAILED }],
    ["rede fora ao assinar", new TypeError("Failed to fetch")],
  ])("%s é o erro comum", async (_, answer) => {
    if (answer instanceof Error) fake.signPhoto.mockRejectedValue(answer);
    else fake.signPhoto.mockResolvedValue(answer);

    const error = await send().catch((e: Error) => e);

    expect(error).not.toBeInstanceOf(SendRefusedError);
    expect(error).not.toBeInstanceOf(NotAPhotoError);
    expect(error).toBeInstanceOf(Error);
  });

  test("cancelar durante a assinatura não envia nada", async () => {
    const abort = control();
    fake.signPhoto.mockImplementation(async () => {
      abort.abort();
      return { ok: true, data: signed };
    });

    await expect(send(abort)).rejects.toThrow();
    expect(FakeRequest.last).toBeNull();
  });

  test("cancelar durante o envio aborta o pedido", async () => {
    const { sent, abort } = await start();

    abort.abort();

    await expect(sent).rejects.toThrow();
  });

  test.each([
    [415, "{}", NOT_A_PHOTO],
    [400, '{"statusCode":"415"}', NOT_A_PHOTO],
    [413, "", PHOTO_TOO_BIG],
    [400, '{"statusCode":"413"}', PHOTO_TOO_BIG],
  ])("resposta %i %s diz o que houve com o arquivo", async (status, body, message) => {
    const { sent, request } = await start();

    request.answer(status, body);

    await expect(sent).rejects.toBeInstanceOf(NotAPhotoError);
    await expect(sent).rejects.toThrow(message);
  });

  test.each([
    [400, '{"statusCode":"409"}'],
    [500, "<html>"],
    [502, "null"],
  ])("resposta %i %s deixa tentar de novo", async (status, body) => {
    const { sent, request } = await start();

    request.answer(status, body);

    const error = await sent.catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(NotAPhotoError);
  });

  test("rede que cai no meio é o erro comum", async () => {
    const { sent, request } = await start();

    request.onerror!();

    await expect(sent).rejects.not.toBeInstanceOf(NotAPhotoError);
  });
});
