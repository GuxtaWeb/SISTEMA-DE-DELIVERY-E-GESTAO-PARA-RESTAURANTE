import { expect, test, vi } from "vitest";
import { getCatalog } from "@/services/catalog";
import { demoCatalog } from "@/services/demo/catalog";
import { generateStaticParams } from "./params";

vi.mock("@/services/catalog", () => ({ getCatalog: vi.fn() }));

test("um endereço por produto", async () => {
  vi.mocked(getCatalog).mockResolvedValue(demoCatalog);

  expect(await generateStaticParams()).toEqual(
    demoCatalog.products.map(({ slug }) => ({ slug })),
  );
});

test("sem produto, um endereço que o banco nunca aceitaria", async () => {
  vi.mocked(getCatalog).mockResolvedValue({ categories: [], products: [] });

  const params = await generateStaticParams();

  // Lista vazia quebra o build do Next.
  expect(params).toHaveLength(1);
  expect(params[0].slug).not.toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
});
