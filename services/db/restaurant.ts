import { cacheLife, cacheTag } from "next/cache";
import { cacheTags } from "@/config/cache-tags";
import { createPublicClient } from "@/lib/supabase/public";
import type { Source } from "./catalog";
import { cacheTimes, readAll, retryOnce, unwrap } from "./read";
import { toRestaurant } from "./restaurant-rows";

export async function readRestaurant(source: Source) {
  "use cache";
  cacheTag(cacheTags.settings, cacheTags.delivery);
  cacheLife({ ...cacheTimes, revalidate: 3600 });

  const client = createPublicClient(source);
  const exact = { count: "exact" } as const;

  return retryOnce(async () => {
    const [settings, hours, zones] = await Promise.all([
      client
        .from("restaurant_settings")
        // Coluna a coluna: o visitante não lê o Pix.
        .select(
          "id, is_demo, name, description, logo_path, logo_width, logo_height, phone, whatsapp, address, pickup_minutes, time_zone, operation_mode, city_cep_ranges, default_fee_cents, default_min_order_cents, accepts_pickup, payments, scheduling_enabled, scheduling_max_days, created_at",
        )
        .single()
        .then((response) => unwrap("restaurant_settings", response)),
      readAll("business_hours", () =>
        client.from("business_hours").select("*", exact).order("id"),
      ),
      readAll("delivery_zones", () =>
        client.from("delivery_zones").select("*", exact).order("id"),
      ),
    ]);
    return toRestaurant({
      settings,
      hours,
      zones,
      supabaseUrl: source.url,
    });
  });
}
