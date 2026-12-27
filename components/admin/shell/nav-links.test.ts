import { expect, test } from "vitest";
import {
  currentHref,
  navGroups,
  splitNav,
  type NavGroup,
  type NavLink,
} from "./nav-links";

const link = (href: string, isMain?: boolean): NavLink => ({
  href,
  label: href,
  icon: navGroups[0].links[0].icon,
  isMain,
});

const hrefs = (links: NavLink[]) => links.map(({ href }) => href);

test("poucos links vão todos à barra, sem Mais", () => {
  const { bar, more } = splitNav([
    { label: null, links: [link("/a", true), link("/b"), link("/c")] },
  ]);

  expect(hrefs(bar)).toEqual(["/a", "/b", "/c"]);
  expect(more).toEqual([]);
});

test("a barra leva até três principais; o resto fica em Mais, por grupo", () => {
  const groups: NavGroup[] = [
    { label: null, links: [link("/a", true), link("/b")] },
    { label: "Só principais", links: [link("/c", true)] },
    { label: "Loja", links: [link("/d", true), link("/e", true), link("/f")] },
  ];
  const { bar, more } = splitNav(groups);

  expect(hrefs(bar)).toEqual(["/a", "/c", "/d"]);
  expect(more.map(({ label, links }) => [label, hrefs(links)])).toEqual([
    [null, ["/b"]],
    ["Loja", ["/e", "/f"]],
  ]);
});

test("no menu de hoje, as configurações ficam em Mais", () => {
  const { bar, more } = splitNav(navGroups);

  expect(bar.map(({ label }) => label)).toEqual(["Início", "Pedidos", "Produtos"]);
  expect(
    more.map(({ label, links }) => [label, links.map((link) => link.label)]),
  ).toEqual([
    [null, ["Clientes", "Financeiro", "Despesas"]],
    ["Cardápio", ["Categorias", "Promoções"]],
    [
      "Configurações",
      [
        "Restaurante",
        "Horários",
        "Entrega e retirada",
        "Regiões de entrega",
        "Pagamento",
      ],
    ],
  ]);
  expect(currentHref("/admin/configuracoes/horarios", navGroups)).toBe(
    "/admin/configuracoes/horarios",
  );
});

test("a tela atual é o link de prefixo mais comprido", () => {
  const groups = [
    { label: null, links: [link("/admin"), link("/admin/pedidos")] },
  ];

  expect(currentHref("/admin/pedidos", groups)).toBe("/admin/pedidos");
  expect(currentHref("/admin/pedidos/7", groups)).toBe("/admin/pedidos");
  expect(currentHref("/admin/pedidos-antigos", groups)).toBe("/admin");
  expect(currentHref("/painel-exemplo", groups)).toBeNull();
});
