/** Os caminhos principais da loja, na ordem do cabeçalho e do rodapé. */
export const storeLinks = [
  { href: "/cardapio", label: "Cardápio" },
  { href: "/cardapio?promocoes=1", label: "Promoções" },
  { href: "/cardapio?categoria=combos", label: "Combos" },
  { href: "/#entrega", label: "Entrega e horários" },
];

export const SEARCH_FIELD_ID = "busca";

/** Abre o cardápio já com o campo de busca pronto para digitar. */
export const searchHref = `/cardapio#${SEARCH_FIELD_ID}`;
