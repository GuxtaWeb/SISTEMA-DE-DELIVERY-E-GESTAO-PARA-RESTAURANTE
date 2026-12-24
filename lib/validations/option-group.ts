import { z } from "zod";
import { cleanLine } from "@/lib/utils/clean-line";
import { plainText } from "@/lib/utils/plain-text";
import { PHOTO_MISSING, photoSchema } from "./photo";

export const OPTION_NAME_MAX = 40;
export const OPTIONS_MAX = 30;
export const OPTION_QUANTITY_MAX = 20;
export const OPTION_PRICE_MAX = 9_999_999;
export const MIN_SELECT_MAX = 20;
/** Trinta opções, vinte de cada. */
export const MAX_SELECT_MAX = OPTIONS_MAX * OPTION_QUANTITY_MAX;

/** "cebola" vira "Sem cebola"; o que já começa por "sem" não ganha outro. */
export function withSem(name: string): string {
  const rest = name.trim().replace(/^sem(\s+|$)/i, "");
  return `Sem ${rest}`.trim();
}

const name = (empty: string) =>
  z
    .string(empty)
    .transform(cleanLine)
    .pipe(
      z
        .string()
        .min(1, empty)
        .max(OPTION_NAME_MAX, `Use um nome com até ${OPTION_NAME_MAX} letras`),
    );

/** Conferido só depois, pela espécie: em tamanho e retirada há o que se ignora. */
const count = z.custom<number>();

const option = z.object({
  id: z.uuid().nullable(),
  name: name("Dê um nome à opção"),
  priceCents: count,
  maxQuantity: count,
  isAvailable: z.boolean(),
  // `src` é só a prévia da tela: o servidor não o grava.
  photo: photoSchema.extend({ src: z.string(PHOTO_MISSING) }).nullable(),
});

const isBetween = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;

export const optionGroupSchema = z
  .object({
    name: name("Dê um nome ao grupo"),
    kind: z.enum(["size", "extra", "removal"], "Escolha o tipo do grupo"),
    minSelect: count,
    maxSelect: count,
    options: z
      .array(option)
      .min(1, "Adicione ao menos uma opção")
      .max(OPTIONS_MAX, `Use até ${OPTIONS_MAX} opções`),
  })
  .superRefine(({ kind, minSelect, maxSelect, options }, context) => {
    const refuse = (path: (string | number)[], message: string) =>
      context.addIssue({ code: "custom", path, message });
    const names = new Set<string>();
    const ids = new Set<string>();

    options.forEach((item, index) => {
      const at = (field: string) => ["options", index, field];
      if (kind === "removal" && /^sem$/i.test(item.name)) {
        refuse(at("name"), "Diga o que sai, como “Sem cebola”");
      }
      const shown = kind === "removal" ? withSem(item.name) : item.name;
      // Só de símbolos, o texto limpo fica vazio: vale o escrito.
      const key = plainText(shown) || shown;
      if (names.has(key)) refuse(at("name"), `Há duas opções chamadas “${item.name}”`);
      names.add(key);
      if (item.id !== null) {
        if (ids.has(item.id)) refuse(at("id"), "Há uma opção repetida");
        ids.add(item.id);
      }
      if (kind === "removal") return;
      if (!isBetween(item.priceCents, 0, OPTION_PRICE_MAX)) {
        refuse(at("priceCents"), "Escreva um valor de 0,00 a 99.999,99");
      }
      if (kind === "extra" && !isBetween(item.maxQuantity, 1, OPTION_QUANTITY_MAX)) {
        refuse(at("maxQuantity"), `Use um número de 1 a ${OPTION_QUANTITY_MAX}`);
      }
    });

    if (kind === "size") {
      const prices = options.map((item) => item.priceCents);
      const lowest = Math.min(...prices);
      if (lowest > 0) {
        refuse(
          ["options", prices.indexOf(lowest), "priceCents"],
          "Deixe o menor tamanho em R$ 0,00: ele é o preço do produto",
        );
      }
    }
    if (kind !== "extra") return;

    if (!isBetween(minSelect, 0, MIN_SELECT_MAX)) {
      refuse(["minSelect"], `Use um mínimo de 0 a ${MIN_SELECT_MAX}`);
    } else if (!isBetween(maxSelect, 1, MAX_SELECT_MAX)) {
      refuse(["maxSelect"], "Use um máximo de pelo menos 1");
    } else if (maxSelect < minSelect) {
      refuse(["maxSelect"], "O máximo não pode ser menor que o mínimo");
    } else if (
      options.reduce((total, item) => total + item.maxQuantity, 0) < minSelect
    ) {
      refuse(["minSelect"], `As opções não chegam a ${minSelect} escolhas`);
    }
  })
  .transform((group) => {
    if (group.kind === "extra") return group;
    const isSize = group.kind === "size";

    return {
      ...group,
      minSelect: isSize ? 1 : 0,
      maxSelect: isSize ? 1 : group.options.length,
      options: group.options.map((item) => ({
        ...item,
        maxQuantity: 1,
        priceCents: isSize ? item.priceCents : 0,
      })),
    };
  });

export type OptionGroupForm = z.infer<typeof optionGroupSchema>;
