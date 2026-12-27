import type { ChosenOption } from "@/types/cart";
import type { OptionGroup, Product } from "@/types/catalog";

/** Quantas vezes a opção foi escolhida. */
export function quantityOf(chosen: ChosenOption[], optionId: string): number {
  return chosen.find((option) => option.optionId === optionId)?.quantity ?? 0;
}

export function countInGroup(
  group: OptionGroup,
  chosen: ChosenOption[],
): number {
  return group.options.reduce(
    (total, option) => total + quantityOf(chosen, option.id),
    0,
  );
}

/** Marca, soma ou tira uma opção sem passar dos limites dela e do grupo. */
export function setOptionQuantity(
  group: OptionGroup,
  chosen: ChosenOption[],
  optionId: string,
  quantity: number,
): ChosenOption[] {
  const option = group.options.find(({ id }) => id === optionId);
  if (!option?.isAvailable) return chosen;

  const isSingleChoice = group.maxSelect === 1;
  const others = chosen.filter(
    (picked) =>
      picked.optionId !== optionId &&
      !(isSingleChoice && belongsTo(group, picked)),
  );
  const room = group.maxSelect - countInGroup(group, others);
  const allowed = Math.min(quantity, option.maxQuantity, room);
  if (allowed <= 0) return others;

  // Quem já estava marcado fica no lugar, para a ordem não dançar na tela.
  const picked = { optionId, quantity: allowed };
  return !isSingleChoice && quantityOf(chosen, optionId) > 0
    ? chosen.map((current) => (current.optionId === optionId ? picked : current))
    : [...others, picked];
}

export function missingInGroup(
  group: OptionGroup,
  chosen: ChosenOption[],
): number {
  return Math.max(0, group.minSelect - countInGroup(group, chosen));
}

/** O tamanho já vem marcado; o resto é escolha da pessoa. */
export function initialSelection(groups: OptionGroup[]): ChosenOption[] {
  return groups
    .filter((group) => group.kind === "size" && group.minSelect === 1)
    .flatMap((group) => {
      const first = group.options.find((option) => option.isAvailable);
      return first ? [{ optionId: first.id, quantity: 1 }] : [];
    });
}

/** O que está marcado na tela passa a valer na escolha. */
export function matchMarks(
  groups: OptionGroup[],
  chosen: ChosenOption[],
  marks: { optionId: string; isMarked: boolean }[],
): ChosenOption[] {
  return marks.reduce((current, { optionId, isMarked }) => {
    const group = groups.find((candidate) =>
      belongsTo(candidate, { optionId, quantity: 1 }),
    );
    return group && isMarked !== quantityOf(current, optionId) > 0
      ? setOptionQuantity(group, current, optionId, isMarked ? 1 : 0)
      : current;
  }, chosen);
}

/** Uma escolha antiga, sem o que saiu do cardápio nem passar dos limites. */
export function keepAvailable(
  groups: OptionGroup[],
  chosen: ChosenOption[],
): ChosenOption[] {
  return chosen.reduce<ChosenOption[]>((kept, picked) => {
    const group = groups.find((candidate) => belongsTo(candidate, picked));
    return group
      ? setOptionQuantity(group, kept, picked.optionId, picked.quantity)
      : kept;
  }, []);
}

/** A escolha pode virar pedido com o cardápio de agora? */
export function selectionFits(
  groups: OptionGroup[],
  chosen: ChosenOption[],
): boolean {
  const options = groups.flatMap((group) => group.options);
  const everyOptionFits = chosen.every(({ optionId, quantity }) => {
    const option = options.find(({ id }) => id === optionId);
    return option?.isAvailable === true && quantity <= option.maxQuantity;
  });

  return (
    everyOptionFits &&
    groups.every((group) => {
      const count = countInGroup(group, chosen);
      return count >= group.minSelect && count <= group.maxSelect;
    })
  );
}

/** Dá para pôr no carrinho sem abrir a página do produto? */
export function canQuickAdd(
  product: Pick<Product, "isAvailable" | "optionGroups">,
): boolean {
  return (
    product.isAvailable &&
    product.optionGroups.every((group) => group.minSelect === 0)
  );
}

function belongsTo(group: OptionGroup, { optionId }: ChosenOption): boolean {
  return group.options.some(({ id }) => id === optionId);
}
