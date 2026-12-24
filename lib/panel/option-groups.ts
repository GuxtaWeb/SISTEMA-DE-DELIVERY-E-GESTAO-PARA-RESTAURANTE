import { describeLimits } from "@/lib/catalog/group-text";
import type { OptionGroupForm } from "@/lib/validations/option-group";
import type { OptionGroupKind } from "@/types/catalog";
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

export const KIND_LABEL: Record<OptionGroupKind, string> = {
  size: "Tamanhos",
  extra: "Adicionais",
  removal: "Retirar ingrediente",
};

export const summaryText = (group: PanelOptionGroup) =>
  `${describeLimits(group)}: ${group.options.map(({ name }) => name).join(", ")}`;

export const alsoInText = (names: readonly string[]) =>
  names.length === 0 ? null : `Também em ${listed(names)}`;

/** Quem usa o grupo além deste produto. */
export const otherUsers = (group: PanelOptionGroup, productId?: string) =>
  group.products.filter(({ id }) => id !== productId).map(({ name }) => name);

export const hasTwoSizeGroups = (groups: readonly PanelOptionGroup[]) =>
  groups.filter(({ kind }) => kind === "size").length > 1;

const SEM = /^sem\s+/i;

/**
 * O "Sem" escrito na frente do campo de uma retirada. O nome salvo que não
 * começa por "Sem" ("Menos doce") fica como está enquanto não for mudado: o
 * servidor o preserva.
 */
export const showsSem = (typed: string, savedName: string | undefined) =>
  savedName === undefined || SEM.test(savedName) || typed !== savedName;

export const newOption = (): OptionGroupForm["options"][number] => ({
  id: null,
  name: "",
  priceCents: 0,
  maxQuantity: 1,
  isAvailable: true,
  photo: null,
});

export function newGroupForm(kind: OptionGroupKind): OptionGroupForm {
  return {
    name: { size: "Tamanho", extra: "Adicionais", removal: "Quer tirar algo?" }[
      kind
    ],
    kind,
    minSelect: 0,
    maxSelect: 3,
    options: [newOption()],
  };
}

/** O grupo salvo como o diálogo o edita: a retirada vem sem o "Sem ". */
export function draftOfGroup(group: PanelOptionGroup): OptionGroupForm {
  const form = optionGroupFormOf(group);
  if (form.kind !== "removal") return form;
  return {
    ...form,
    options: form.options.map((option) => ({
      ...option,
      name: option.name.replace(SEM, ""),
    })),
  };
}

/** O que mover para a lista chegar à ordem nova, quando um item só andou. */
export function moveOf(
  before: readonly string[],
  after: readonly string[],
): [from: number, to: number] | null {
  const first = before.findIndex((id, index) => id !== after[index]);
  if (first < 0) return null;
  // Desceu: quem estava no primeiro lugar diferente foi para longe.
  return after[first] === before[first + 1]
    ? [first, after.indexOf(before[first])]
    : [before.indexOf(after[first]), first];
}
