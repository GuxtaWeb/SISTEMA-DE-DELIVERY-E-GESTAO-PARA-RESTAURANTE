import { z } from "zod";
import { sceneIds } from "@/lib/scenes/scenes";
import { SLOT_LIMIT } from "@/lib/showcase/ingredient-slots";
import { cleanLine } from "@/lib/utils/clean-line";
import { PHOTO_MISSING, photoSchema } from "./photo";
import { INVISIBLE } from "./settings";

/* Os limites saem do palco: o que cabe nele com os slides de demonstração. */
export const SLIDE_EYEBROW_MAX = 30;
export const SLIDE_LINE_MAX = 16;
export const SLIDE_DESCRIPTION_MAX = 120;
export const SLIDE_BUTTON_MAX = 22;
export const SLIDE_INGREDIENTS_MAX = SLOT_LIMIT.wide;

export const SLIDE_PHOTO_NEEDED = "Envie uma foto para o slide";

const text = z
  .string()
  .transform((typed) => {
    const clean = cleanLine(typed);
    // Só com caracteres invisíveis, é vazio.
    return clean.replace(INVISIBLE, "").trim() ? clean : "";
  });

const adjust = (min: number, max: number) =>
  z.number().min(min, PHOTO_MISSING).max(max, PHOTO_MISSING).nullable();

const piece = photoSchema.extend({
  src: z.string(PHOTO_MISSING),
  scale: adjust(0.5, 2),
  rotation: adjust(-360, 360),
});

export const slideSchema = z
  .object({
    target: z.enum(["product", "category"], "Escolha para onde o slide leva"),
    productId: z.string(),
    categoryId: z.string(),
    eyebrow: text,
    line1: text,
    line2: text,
    description: text,
    sceneId: z.enum(sceneIds, "Escolha o visual"),
    photo: photoSchema.extend({ src: z.string(PHOTO_MISSING) }).nullable(),
    primaryLabel: text,
    secondaryLabel: text,
    ingredients: z
      .array(piece)
      .max(SLIDE_INGREDIENTS_MAX, `Use até ${SLIDE_INGREDIENTS_MAX} ingredientes`),
    isActive: z.boolean(),
  })
  .superRefine((slide, context) => {
    const refuse = (path: keyof typeof slide, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });
    const required = (
      path: "eyebrow" | "line1" | "description" | "primaryLabel",
      max: number,
      missing: string,
      tooLong: string,
    ) => {
      if (!slide[path]) refuse(path, missing);
      else if (slide[path].length > max) refuse(path, tooLong);
    };
    const isId = (id: string) => z.uuid().safeParse(id).success;
    const lineTooLong = `Use até ${SLIDE_LINE_MAX} letras por linha`;
    const buttonTooLong = `Use um texto com até ${SLIDE_BUTTON_MAX} letras`;

    if (slide.target === "product") {
      if (!isId(slide.productId)) refuse("productId", "Escolha o produto ou combo");
    } else if (!isId(slide.categoryId)) {
      refuse("categoryId", "Escolha a categoria");
    }

    required("eyebrow", SLIDE_EYEBROW_MAX, "Escreva a etiqueta", `Use uma etiqueta com até ${SLIDE_EYEBROW_MAX} letras`);
    required("line1", SLIDE_LINE_MAX, "Escreva o título", lineTooLong);
    if (slide.line2.length > SLIDE_LINE_MAX) refuse("line2", lineTooLong);
    required("description", SLIDE_DESCRIPTION_MAX, "Escreva uma descrição", `Use uma descrição com até ${SLIDE_DESCRIPTION_MAX} letras`);
    required("primaryLabel", SLIDE_BUTTON_MAX, "Escreva o texto do botão", buttonTooLong);

    if (slide.target === "category") {
      if (!slide.photo) refuse("photo", SLIDE_PHOTO_NEEDED);
      return;
    }
    // O segundo botão: categoria e texto, os dois ou nenhum.
    if (slide.secondaryLabel && !isId(slide.categoryId)) {
      refuse("categoryId", "Escolha a categoria do segundo botão");
    } else if (slide.categoryId && !slide.secondaryLabel) {
      refuse("secondaryLabel", "Escreva o texto do segundo botão");
    } else if (slide.secondaryLabel.length > SLIDE_BUTTON_MAX) {
      refuse("secondaryLabel", buttonTooLong);
    }
  });

export type SlideForm = z.infer<typeof slideSchema>;
