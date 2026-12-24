import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { POST } from "./route";

const fake = vi.hoisted(() => ({ requireAdmin: vi.fn(), read: vi.fn() }));

vi.mock("@/services/auth", () => ({ requireAdmin: fake.requireAdmin }));
vi.mock("@/services/panel-customers", () => ({ readCustomers: fake.read }));

const post = (body: string) =>
  POST(
    new NextRequest("https://loja.exemplo/admin/clientes/lista", {
      method: "POST",
      body,
    }),
  );
const query = (busca: string, pagina = 1) => JSON.stringify({ busca, pagina });
const answer = { total: 0, customers: [], timeZone: "UTC" };
const logged = () => JSON.stringify(vi.mocked(console.error).mock.calls);

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.read.mockResolvedValue(answer);
});

test("devolve a leitura, sem guardar em cache", async () => {
  const response = await post(query(" Ana ", 3));

  expect(await response.json()).toEqual(answer);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(fake.read).toHaveBeenCalledWith({ search: "Ana", page: 3 });
});

test.each(["", "não é json", "null", query("a".repeat(81)), query("", 0)])(
  "entrada inválida (%j) é 400 e nada é lido",
  async (body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(fake.read).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  },
);

test("falha é 503, e o registro só tem o código", async () => {
  fake.read.mockRejectedValue(
    Object.assign(new Error("Ana 11900000001"), { code: "57014" }),
  );
  const response = await post(query("11900000001"));

  expect(response.status).toBe(503);
  expect(await response.text()).toBe("");
  expect(logged()).toContain("57014");
  expect(logged()).not.toContain("Ana");
  expect(logged()).not.toContain("11900000001");
});

test("sem administrador nada é lido, e o desvio segue", async () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
    digest: "NEXT_REDIRECT;replace;/admin/login;307;",
  });
  fake.requireAdmin.mockRejectedValue(redirect);

  await expect(post(query(""))).rejects.toBe(redirect);
  expect(fake.read).not.toHaveBeenCalled();
});
