import { expect, test, vi } from "vitest";
import { describeMenu } from "@/components/store/menu/menu-topics";
import { demoCatalog } from "@/services/demo/catalog";
import { generateMetadata } from "./page";

vi.mock("next/cache", () => ({ io: async () => {} }));

test("os metadados do cardápio seguem as categorias", async () => {
  expect(await generateMetadata()).toEqual({
    title: "Cardápio",
    description: describeMenu(demoCatalog.categories),
    alternates: { canonical: "/cardapio" },
  });
});
