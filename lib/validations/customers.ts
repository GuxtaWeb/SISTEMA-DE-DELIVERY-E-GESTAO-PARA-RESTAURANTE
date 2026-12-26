import { z } from "zod";

export const CUSTOMERS_PER_PAGE = 20;
/** O banco recusa busca maior. */
export const SEARCH_MAX = 80;
const PAGE_MAX = 10_000;

const page = z.number().int().min(1).max(PAGE_MAX);

export const customerQuerySchema = z.object({
  busca: z.string().trim().max(SEARCH_MAX),
  pagina: page,
});

/** A página que vem do endereço: valor estranho vale 1. */
export const customerPageSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(page)
  .catch(1);
