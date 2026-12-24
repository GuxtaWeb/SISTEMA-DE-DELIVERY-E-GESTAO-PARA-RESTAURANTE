import { z } from "zod";
import { sceneIds } from "@/lib/scenes/scenes";
import { cleanLine } from "@/lib/utils/clean-line";

export const CATEGORY_NAME_MAX = 40;
export const CATEGORY_DESCRIPTION_MAX = 160;

const line = (empty: string, max: number, tooLong: string) =>
  z
    .string(empty)
    .transform(cleanLine)
    .pipe(z.string().min(1, empty).max(max, tooLong));

export const categorySchema = z.object({
  name: line(
    "Dê um nome à categoria",
    CATEGORY_NAME_MAX,
    `Use um nome com até ${CATEGORY_NAME_MAX} letras`,
  ),
  description: line(
    "Escreva uma frase curta",
    CATEGORY_DESCRIPTION_MAX,
    `Use uma frase com até ${CATEGORY_DESCRIPTION_MAX} letras`,
  ),
  sceneId: z.enum(sceneIds, "Escolha o visual"),
  isActive: z.boolean(),
});

export type CategoryForm = z.infer<typeof categorySchema>;
