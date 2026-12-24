import { expect, test } from "vitest";
import { toCatalog } from "@/services/db/catalog-rows";
import { toRestaurant } from "@/services/db/restaurant-rows";
import { toShowcase } from "@/services/db/showcase-rows";
import { demoCatalog } from "@/services/demo/catalog";
import { demoRestaurant } from "@/services/demo/restaurant";
import { restoreDemo } from "@/services/demo/round-trip";
import { demoShowcase } from "@/services/demo/showcase";
import { local, visitorClient } from "./local-supabase";

const client = visitorClient();

/** Erro vira falha, e não lista vazia. */
async function read<Row>(
  query: PromiseLike<{ data: Row | null; error: Error | null }>,
): Promise<Row> {
  const { data, error } = await query;
  if (error) throw error;
  return data!;
}

test("o visitante lê do banco a demonstração inteira", async (ctx) => {
  const products = await read(client.from("products").select("*"));
  if (products.length === 0) {
    const warning = "Banco sem a carga da demonstração: rode npm run db:reset.";
    // O relatório padrão não mostra o motivo do pulo.
    console.warn(warning);
    ctx.skip(warning);
  }

  const catalog = toCatalog(
    {
      categories: await read(client.from("categories").select("*")),
      products,
      optionGroups: await read(
        client.from("product_option_groups").select("*"),
      ),
      options: await read(client.from("product_options").select("*")),
      groupLinks: await read(
        client.from("product_option_group_links").select("*"),
      ),
      comboItems: await read(client.from("combo_items").select("*")),
    },
    { supabaseUrl: local.url, now: new Date() },
  );
  const showcase = toShowcase(
    await read(client.from("featured_slides").select("*")),
    catalog,
    local.url,
  );
  const restaurant = toRestaurant({
    settings: await read(
      client
        .from("restaurant_settings")
        // Coluna a coluna: o visitante não lê o Pix.
        .select(
          "id, is_demo, name, description, logo_path, logo_width, logo_height, phone, whatsapp, address, pickup_minutes, time_zone, operation_mode, city_cep_ranges, default_fee_cents, default_min_order_cents, accepts_pickup, payments, scheduling_enabled, scheduling_max_days, created_at",
        )
        .single(),
    ),
    hours: await read(client.from("business_hours").select("*")),
    zones: await read(client.from("delivery_zones").select("*")),
  });

  expect(restaurant.isDemo).toBe(true);
  expect(
    restoreDemo({ catalog, showcase, restaurant }, local.url),
  ).toStrictEqual({
    catalog: demoCatalog,
    showcase: demoShowcase,
    restaurant: demoRestaurant,
  });
});
