import { readFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { loadPhoto } from "./load-photo";

const DEMO = "/images/products/x-bacon.webp";
const LIMITS = { timeoutMs: 1000, maxBytes: 100_000 };
const BUCKET = "/storage/v1/object/public/cardapio";

/** Cada teste diz o que o servidor responde em cada caminho. */
const routes: Record<string, (response: ServerResponse) => void> = {};
const server = createServer((request, response) => {
  routes[request.url!](response);
});
let origin: string;
/** Onde ficam as fotos deste banco de mentira. */
let base: string;
let photo: Buffer;

beforeAll(async () => {
  photo = await readFile(`public${DEMO}`);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  base = `${origin}${BUCKET}`;
});

const useDatabase = (url: string) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_teste");
};

beforeEach(() => useDatabase(origin));

afterAll(() => {
  vi.unstubAllEnvs();
  server.closeAllConnections();
  server.close();
});

const send =
  (body: string | Buffer, type = "image/webp", status = 200) =>
  (response: ServerResponse) => {
    response.writeHead(status, { "content-type": type });
    response.end(body);
  };

test("foto por endereço é a mesma do disco", async () => {
  routes[`${BUCKET}/photo`] = send(photo);
  const limits = { ...LIMITS, maxBytes: photo.length };

  expect(await loadPhoto(`${base}/photo`, limits)).toEqual(photo);
  expect(await loadPhoto(DEMO)).toEqual(photo);
});

test("content-type em maiúsculas também vale", async () => {
  routes[`${BUCKET}/upper`] = send(photo, "IMAGE/WEBP");

  expect(await loadPhoto(`${base}/upper`)).toEqual(photo);
});

test("pede ao Next para não guardar a resposta", async () => {
  routes[`${BUCKET}/photo`] = send(photo);
  const fetched = vi.spyOn(globalThis, "fetch");
  await loadPhoto(`${base}/photo`);

  expect(fetched.mock.lastCall?.[1]).toMatchObject({ cache: "no-store" });
  fetched.mockRestore();
});

const big = Buffer.alloc(LIMITS.maxBytes + 1);
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>';

test.each<[string, (response: ServerResponse) => void, RegExp]>([
  ["404", send("nada", "text/plain", 404), /status 404/],
  ["500", send("erro", "text/plain", 500), /status 500/],
  ["página no lugar da foto", send("<html></html>", "text/html"), /text\/html/],
  ["HTML dito PNG", send("<html></html>", "image/png"), /não é uma imagem/],
  ["SVG", send(svg, "image/svg+xml"), /formato svg/],
  ["SVG dito PNG", send(svg, "image/png"), /formato svg/],
  [
    "grande, com content-length",
    (response) => {
      response.writeHead(200, {
        "content-type": "image/webp",
        "content-length": big.length,
      });
      response.end(big);
    },
    /grande demais/,
  ],
  [
    "grande, sem content-length",
    (response) => {
      response.writeHead(200, { "content-type": "image/webp" });
      response.write(big);
      response.end();
    },
    /grande demais/,
  ],
  ["cabeçalho que não chega", () => {}, /tempo esgotado/],
  [
    "corpo que não termina",
    (response) => {
      response.writeHead(200, { "content-type": "image/webp" });
      response.write("começo");
    },
    /tempo esgotado/,
  ],
  [
    "redirecionamento",
    (response) => {
      response.writeHead(302, { location: `${BUCKET}/photo` });
      response.end();
    },
    /redirect/,
  ],
])("recusa: %s", async (_, route, reason) => {
  routes[`${BUCKET}/bad`] = route;

  await expect(loadPhoto(`${base}/bad`, LIMITS)).rejects.toThrow(reason);
});

test("recusa imagem com pixels demais", async () => {
  routes[`${BUCKET}/huge`] = send(
    await sharp({
      create: { width: 8000, height: 7000, channels: 3, background: "#000" },
    })
      .png()
      .toBuffer(),
    "image/png",
  );

  await expect(
    loadPhoto(`${base}/huge`, { timeoutMs: 5000, maxBytes: 1_000_000 }),
  ).rejects.toThrow(/pixels/);
}, 30_000);

test.each(["jpeg", "png", "avif"] as const)("aceita %s", async (format) => {
  const file = await sharp(photo).resize(40)[format]().toBuffer();
  routes[`${BUCKET}/format`] = send(file, `image/${format}`);

  expect(await loadPhoto(`${base}/format`)).toEqual(file);
});

test("servidor desligado", async () => {
  useDatabase("http://127.0.0.1:1");

  await expect(
    loadPhoto(`http://127.0.0.1:1${BUCKET}/photo`, LIMITS),
  ).rejects.toThrow(/não baixada/);
});

test.each<[string, () => string]>([
  ["outro servidor", () => `http://127.0.0.1:1${BUCKET}/photo`],
  ["outra pasta do mesmo servidor", () => `${origin}/photo`],
  ["pasta vizinha", () => `${base}-outra/photo`],
  ["saída por ..", () => `${base}/../outro/photo`],
  ["saída por .. codificado", () => `${base}/%2e%2e/outro/photo`],
  ["protocolo estranho", () => "file:///etc/hosts"],
  ["data:", () => "data:image/png;base64,AAAA"],
])("não baixa de fora do armazenamento: %s", async (_, src) => {
  const fetched = vi.spyOn(globalThis, "fetch");

  await expect(loadPhoto(src(), LIMITS)).rejects.toThrow(/fora do armazena/);
  expect(fetched).not.toHaveBeenCalled();
  fetched.mockRestore();
});

test("sem banco, nenhum download", async () => {
  useDatabase("");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");

  await expect(loadPhoto(`${base}/photo`, LIMITS)).rejects.toThrow(
    /fora do armazena/,
  );
});

test("a senha do endereço não aparece na mensagem", async () => {
  const src = base.replace("//", "//ana:segredo@");

  await expect(loadPhoto(`${src}/photo`, LIMITS)).rejects.toThrow(
    /^(?!.*segredo).*fora do armazena/,
  );
});

test.each([
  ["endereço quebrado", "foto.png", /inválido/],
  ["fora de public/", "/../package.json", /fora de public/],
])("recusa: %s", async (_, src, reason) => {
  await expect(loadPhoto(src, LIMITS)).rejects.toThrow(reason);
});

test("falha seguida de sucesso no mesmo endereço", async () => {
  routes[`${BUCKET}/flaky`] = send("erro", "text/plain", 500);
  await expect(loadPhoto(`${base}/flaky`)).rejects.toThrow();

  routes[`${BUCKET}/flaky`] = send(photo);
  expect(await loadPhoto(`${base}/flaky`)).toEqual(photo);
});
