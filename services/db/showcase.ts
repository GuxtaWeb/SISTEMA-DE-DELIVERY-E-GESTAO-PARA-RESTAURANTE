import { cacheLife, cacheTag } from "next/cache";
import { cacheTags } from "@/config/cache-tags";
import { createPublicClient } from "@/lib/supabase/public";
import { readCatalog, type Source } from "./catalog";
import { cacheTimes, readAll, retryOnce } from "./read";
import { toShowcase } from "./showcase-rows";

export async function readShowcase(source: Source) {
  "use cache";
  cacheTag(cacheTags.showcase, cacheTags.catalog);
  cacheLife({ ...cacheTimes, revalidate: 3600 });

  const client = createPublicClient(source);
  // Juntas: uma depois da outra, a falha levaria o dobro do tempo.
  const [slides, catalog] = await Promise.all([
    retryOnce(() =>
      readAll("featured_slides", () =>
        client
          .from("featured_slides")
          .select("*", { count: "exact" })
          .order("id"),
      ),
    ),
    readCatalog(source),
  ]);
  return toShowcase(slides, catalog, source.url);
}
