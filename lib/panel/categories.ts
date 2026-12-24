import type { CategoryForm } from "@/lib/validations/category";
import type { PanelCategory } from "@/types/panel";

/* As contas e os textos das telas de categoria, sem navegador. */

const counted = (count: number) =>
  count === 1 ? "1 produto" : `${count} produtos`;

export const productCountText = (count: number) =>
  count === 0 ? "Nenhum produto" : counted(count);

/** Por que não dá para apagar, e o que fazer. */
export function inUseText(count: number): string {
  const them = count === 1 ? "esse produto" : "esses produtos";
  return `Há ${counted(count)} nesta categoria, por isso não dá para apagar. Mude ${them} de categoria ou, se só quer tirar a categoria da loja, desligue “Aparece no cardápio” e salve.`;
}

export function slidesGoneText(count: number): string | null {
  if (count === 0) return null;
  return count === 1
    ? "1 slide do banner que leva a ela deixa de aparecer."
    : `${count} slides do banner que levam a ela deixam de aparecer.`;
}

/** A lista na ordem dos ids, sem mexer na original. */
export function orderByIds<Item extends { id: string }>(
  items: readonly Item[],
  ids: readonly string[],
): Item[] {
  const place = ({ id }: Item) => {
    const index = ids.indexOf(id);
    return index < 0 ? ids.length : index;
  };
  return [...items].sort((a, b) => place(a) - place(b));
}

export const categoryFormOf = ({
  name,
  description,
  sceneId,
  isActive,
}: PanelCategory): CategoryForm => ({ name, description, sceneId, isActive });
