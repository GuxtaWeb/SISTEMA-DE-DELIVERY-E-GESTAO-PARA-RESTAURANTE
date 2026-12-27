import { afterEach, expect, test, vi } from "vitest";

/** A configuração é montada na importação. */
async function configFor(url: string, key: string) {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
  vi.resetModules();
  return (await import("./next.config")).default;
}

const imagesFor = async (url: string, key: string) =>
  (await configFor(url, key)).images;

/** Os cabeçalhos de um endereço: vale a última regra que serve, como no Next. */
async function headersFor(path: string, url = "", key = "") {
  const rules = await (await configFor(url, key)).headers!();
  const matching = rules.filter(({ source }) =>
    path.startsWith(source.replace(":path*", "")),
  );
  return Object.fromEntries(
    matching.flatMap(({ headers }) => headers.map((h) => [h.key, h.value])),
  );
}

const policyFor = async (url = "", key = "") =>
  Object.fromEntries(
    (await headersFor("/", url, key))["Content-Security-Policy"]
      .split("; ")
      .map((rule) => {
        const [name, ...sources] = rule.split(" ");
        return [name, sources];
      }),
  );

afterEach(() => {
  vi.unstubAllEnvs();
});

test("sem banco, nada muda nas imagens", async () => {
  expect(await imagesFor("", "")).toBeUndefined();
});

test.each([
  ["https://exemplo.supabase.co", false],
  ["http://127.0.0.1:54321", true],
])("com banco em %s, só as fotos dele", async (url, isLocal) => {
  const images = await imagesFor(url, "sb_publishable_teste");

  expect(images).toEqual({
    remotePatterns: [new URL(`${url}/storage/v1/object/public/cardapio/**`)],
    maximumRedirects: 0,
    dangerouslyAllowLocalIP: isLocal,
  });
});

test.each(["/", "/admin/login", "/api/catalogo", "/pedido/x/agora"])(
  "%s não abre dentro de outro site nem tem o tipo adivinhado",
  async (path) => {
    expect(await headersFor(path)).toMatchObject({
      "Content-Security-Policy": expect.stringContaining(
        "frame-ancestors 'none'",
      ),
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
    });
  },
);

test("o endereço do pedido não vai a lugar nenhum; os outros, só a origem", async () => {
  const policy = async (path: string) =>
    (await headersFor(path))["Referrer-Policy"];

  expect(await policy("/pedido/codigo-secreto")).toBe("no-referrer");
  expect(await policy("/pedido/codigo-secreto/agora")).toBe("no-referrer");
  expect(await policy("/cardapio")).toBe("strict-origin-when-cross-origin");
});

test.each([
  ["https://exemplo.supabase.co", "wss://exemplo.supabase.co"],
  ["http://127.0.0.1:54321", "ws://127.0.0.1:54321"],
])("com banco em %s, a página só fala com ele", async (url, socket) => {
  const policy = await policyFor(url, "sb_publishable_teste");

  expect(policy["connect-src"]).toEqual(["'self'", url, socket]);
  expect(policy["img-src"]).toContain(
    `${url}/storage/v1/object/public/cardapio/`,
  );
  expect(policy["script-src"]).toEqual(["'self'", "'unsafe-inline'"]);
});

test("sem banco, a página só fala com a própria loja", async () => {
  expect((await policyFor())["connect-src"]).toEqual(["'self'"]);
});

test("`eval` só no servidor de desenvolvimento", async () => {
  vi.stubEnv("NODE_ENV", "development");

  expect((await policyFor())["script-src"]).toContain("'unsafe-eval'");
});
