import { readFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { loadPhoto } from "./load-photo";

const DEMO = "/images/products/x-bacon.webp";
const LIMITS = { timeoutMs: 1000, maxBytes: 100_000 };

/** Cada teste diz o que o servidor responde em cada caminho. */
const routes: Record<string, (response: ServerResponse) => void> = {};
const server = createServer((request, response) => {
  routes[request.url!](response);
});
let origin: string;
let photo: Buffer;

beforeAll(async () => {
  photo = await readFile(`public${DEMO}`);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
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
  routes["/photo"] = send(photo);
  const limits = { ...LIMITS, maxBytes: photo.length };

  expect(await loadPhoto(`${origin}/photo`, limits)).toEqual(photo);
  expect(await loadPhoto(DEMO)).toEqual(photo);
});

test("content-type em maiúsculas também vale", async () => {
  routes["/upper"] = send(photo, "IMAGE/WEBP");

  expect(await loadPhoto(`${origin}/upper`)).toEqual(photo);
});

test("pede ao Next para não guardar a resposta", async () => {
  routes["/photo"] = send(photo);
  const fetched = vi.spyOn(globalThis, "fetch");
  await loadPhoto(`${origin}/photo`);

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
      response.writeHead(302, { location: "/photo" });
      response.end();
    },
    /redirect/,
  ],
])("recusa: %s", async (_, route, reason) => {
  routes["/bad"] = route;

  await expect(loadPhoto(`${origin}/bad`, LIMITS)).rejects.toThrow(reason);
});

test("recusa imagem com pixels demais", async () => {
  routes["/huge"] = send(
    await sharp({
      create: { width: 8000, height: 7000, channels: 3, background: "#000" },
    })
      .png()
      .toBuffer(),
    "image/png",
  );

  await expect(
    loadPhoto(`${origin}/huge`, { timeoutMs: 5000, maxBytes: 1_000_000 }),
  ).rejects.toThrow(/pixels/);
}, 30_000);

test.each(["jpeg", "png", "avif"] as const)("aceita %s", async (format) => {
  const file = await sharp(photo).resize(40)[format]().toBuffer();
  routes["/format"] = send(file, `image/${format}`);

  expect(await loadPhoto(`${origin}/format`)).toEqual(file);
});

test.each([
  ["servidor desligado", "http://127.0.0.1:1/photo", /não baixada/],
  ["protocolo estranho", "file:///etc/hosts", /protocolo/],
  ["data:", "data:image/png;base64,AAAA", /protocolo/],
  ["endereço quebrado", "foto.png", /inválido/],
  ["endereço com senha", "http://ana:segredo@127.0.0.1/", /usuário ou senha$/],
  ["fora de public/", "/../package.json", /fora de public/],
])("recusa: %s", async (_, src, reason) => {
  await expect(loadPhoto(src, LIMITS)).rejects.toThrow(reason);
});

test("falha seguida de sucesso no mesmo endereço", async () => {
  routes["/flaky"] = send("erro", "text/plain", 500);
  await expect(loadPhoto(`${origin}/flaky`)).rejects.toThrow();

  routes["/flaky"] = send(photo);
  expect(await loadPhoto(`${origin}/flaky`)).toEqual(photo);
});
