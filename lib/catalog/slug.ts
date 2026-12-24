import { plainText } from "@/lib/utils/plain-text";

/** Chaves que o cardápio já usa para as suas escolhas (menu-topics). */
export const RESERVED_CATEGORY_SLUGS = ["tudo", "promocoes"] as const;

/** O nome como endereço. Vazio quando não sobra letra nem número. */
export function toSlug(name: string): string {
  return plainText(name).replaceAll(" ", "-");
}

/** O primeiro livre entre base, base-2, base-3… */
export function freeSlug(
  base: string,
  taken: readonly string[],
  fallback: string,
): string {
  const root = base || fallback;
  const used = new Set(taken);
  let slug = root;
  for (let n = 2; used.has(slug); n++) slug = `${root}-${n}`;
  return slug;
}
