import {
  BadgePercent,
  ChartColumn,
  ClipboardList,
  Clock,
  CreditCard,
  House,
  Map,
  Receipt,
  Store,
  Tags,
  Truck,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

export type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Vai para a barra do celular; o resto fica em "Mais". */
  isMain?: boolean;
};

/** Grupo sem nome não tem título. */
export type NavGroup = { label: string | null; links: NavLink[] };

/** O menu mostra só o que existe. Tela nova entra aqui. */
export const navGroups: NavGroup[] = [
  {
    label: null,
    links: [
      {
        href: "/admin/dashboard",
        label: "Início",
        icon: House,
        isMain: true,
      },
      {
        href: "/admin/pedidos",
        label: "Pedidos",
        icon: ClipboardList,
        isMain: true,
      },
      { href: "/admin/clientes", label: "Clientes", icon: Users },
      { href: "/admin/financeiro", label: "Financeiro", icon: ChartColumn },
      { href: "/admin/despesas", label: "Despesas", icon: Receipt },
    ],
  },
  {
    label: "Cardápio",
    links: [
      {
        href: "/admin/produtos",
        label: "Produtos",
        icon: UtensilsCrossed,
        isMain: true,
      },
      {
        href: "/admin/categorias",
        label: "Categorias",
        icon: Tags,
        isMain: true,
      },
      { href: "/admin/promocoes", label: "Promoções", icon: BadgePercent },
    ],
  },
  {
    label: "Configurações",
    links: [
      { href: "/admin/configuracoes", label: "Restaurante", icon: Store },
      { href: "/admin/configuracoes/horarios", label: "Horários", icon: Clock },
      {
        href: "/admin/configuracoes/entrega",
        label: "Entrega e retirada",
        icon: Truck,
      },
      {
        href: "/admin/configuracoes/regioes",
        label: "Regiões de entrega",
        icon: Map,
      },
      {
        href: "/admin/configuracoes/pagamento",
        label: "Pagamento",
        icon: CreditCard,
      },
    ],
  },
];

/** Com o botão "Mais" e o da conta, é o que cabe em 360 px. */
const BAR_SIZE = 3;

/** O que vai para a barra do celular e o que sobra para "Mais". */
export function splitNav(groups: NavGroup[]): {
  bar: NavLink[];
  more: NavGroup[];
} {
  const all = groups.flatMap(({ links }) => links);
  if (all.length <= BAR_SIZE) return { bar: all, more: [] };

  const bar = all.filter(({ isMain }) => isMain).slice(0, BAR_SIZE);
  const more = groups
    .map(({ label, links }) => ({
      label,
      links: links.filter((link) => !bar.includes(link)),
    }))
    .filter(({ links }) => links.length > 0);
  return { bar, more };
}

/** A tela atual: o link de prefixo mais comprido. */
export function currentHref(
  pathname: string,
  groups: NavGroup[],
): string | null {
  const [best] = groups
    .flatMap(({ links }) => links.map(({ href }) => href))
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length);
  return best ?? null;
}
