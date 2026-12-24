import type { OptionGroupForm } from "@/lib/validations/option-group";
import type { PanelOptionGroup } from "@/types/panel";

/* As contas e os textos das telas de grupo de opções, sem navegador. */

const listed = (names: readonly string[]) =>
  new Intl.ListFormat("pt-BR").format(names);

/** Aviso antes de salvar; null quando ninguém mais usa. */
export const usedByText = (names: readonly string[]) =>
  names.length === 0
    ? null
    : `Este grupo também é usado por ${listed(names)}. A mudança vale para todos.`;

/** Por que não dá para apagar, e o que fazer. */
export const inUseByText = (names: readonly string[]) =>
  `Este grupo é usado por ${listed(names)}. Tire-o ${
    names.length === 1 ? "desse produto" : "desses produtos"
  } antes.`;

export const optionGroupFormOf = ({
  name,
  kind,
  minSelect,
  maxSelect,
  options,
}: PanelOptionGroup): OptionGroupForm => ({
  name,
  kind,
  minSelect,
  maxSelect,
  options,
});
