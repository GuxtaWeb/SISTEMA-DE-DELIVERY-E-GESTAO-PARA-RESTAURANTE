import { describe, expect, test } from "vitest";
import { toCatalog } from "@/services/db/catalog-rows";
import { toRestaurant } from "@/services/db/restaurant-rows";
import { toShowcase } from "@/services/db/showcase-rows";
import { demoCatalog } from "./catalog";
import { demoRestaurant } from "./restaurant";
import { restoreDemo } from "./round-trip";
import { demoShowcase } from "./showcase";
import { type DemoRows, toDemoRows } from "./to-rows";

/*
 * supabase/seed.sql é gerado aqui, a partir da demonstração. Mudou um dado dela,
 * este teste falha; para atualizar, `npx vitest run services/demo/seed.test.ts -u`.
 */

const HEADER = `-- Gerado por services/demo/seed.test.ts: não edite.
-- Para atualizar: npx vitest run services/demo/seed.test.ts -u
-- A demonstração, só para o banco local.`;

/** O único lugar que escapa texto. No SQL padrão, a barra invertida não é especial. */
const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;

const insert = (table: string, rows: object[]) => {
  const list = rows.map((row) => JSON.stringify(row)).join(",\n");
  return `insert into public.${table} select * from jsonb_populate_recordset(null::public.${table}, ${quote(`[\n${list}\n]`)});`;
};

function toSeed({ catalog, slides, settings, hours, zones }: DemoRows): string {
  // `id` e `created_at` são da linha que a migration criou.
  const columns = Object.keys(settings)
    .filter((column) => column !== "id" && column !== "created_at")
    .join(", ");

  // A ordem respeita as chaves estrangeiras.
  return `${HEADER}
begin;
-- Com cardápio no banco, nada muda: o erro aborta a transação inteira.
do $$ begin
  if exists (select 1 from public.products) then
    raise exception 'O banco já tem produtos: a demonstração não foi carregada.';
  end if;
end $$;

${[
  insert("categories", catalog.categories),
  insert("products", catalog.products),
  insert("product_option_groups", catalog.optionGroups),
  insert("product_options", catalog.options),
  insert("product_option_group_links", catalog.groupLinks),
  insert("combo_items", catalog.comboItems),
  insert("featured_slides", slides),
  insert("business_hours", hours),
  insert("delivery_zones", zones),
  `update public.restaurant_settings set (${columns}) = (select ${columns} from jsonb_populate_record(null::public.restaurant_settings, ${quote(JSON.stringify(settings))}));`,
].join("\n\n")}
commit;
`;
}

const SUPABASE_URL = "http://127.0.0.1:54321";

const allTables = ({ catalog, slides, hours, zones }: DemoRows) => ({
  ...catalog,
  slides,
  hours,
  zones,
});

/** A API não garante ordem: quem ordena são as colunas. */
const reversed = ({ catalog, slides, settings, hours, zones }: DemoRows) => ({
  catalog: Object.fromEntries(
    Object.entries(catalog).map(([name, rows]) => [name, rows.toReversed()]),
  ) as DemoRows["catalog"],
  slides: slides.toReversed(),
  settings,
  hours: hours.toReversed(),
  zones: zones.toReversed(),
});

test("o seed.sql guardado é o da demonstração", async () => {
  await expect(toSeed(toDemoRows())).toMatchFileSnapshot(
    "../../supabase/seed.sql",
  );
});

test("apóstrofo não fecha o texto do SQL, e o resto passa como está", () => {
  const rows = [{ name: `Pão d'água "da casa" \\ '; drop table x; --` }];
  const sql = insert("categories", rows);
  const inside = sql.slice(sql.indexOf("'") + 1, sql.lastIndexOf("'"));

  expect(inside.replaceAll("''", "")).not.toContain("'");
  expect(JSON.parse(inside.replaceAll("''", "'"))).toEqual(rows);
});

describe("as linhas da demonstração", () => {
  test.each([
    ["na ordem", toDemoRows()],
    ["fora de ordem", reversed(toDemoRows())],
  ])("voltam iguais a ela, %s", (_, rows) => {
    const catalog = toCatalog(rows.catalog, {
      supabaseUrl: SUPABASE_URL,
      now: new Date(),
    });
    const showcase = toShowcase(rows.slides, catalog, SUPABASE_URL);
    const restaurant = toRestaurant(rows);

    expect(
      restoreDemo({ catalog, showcase, restaurant }, SUPABASE_URL),
    ).toStrictEqual({
      catalog: demoCatalog,
      showcase: demoShowcase,
      restaurant: demoRestaurant,
    });
  });

  test("têm ids sempre iguais, válidos e únicos em cada tabela", () => {
    expect(toDemoRows()).toEqual(toDemoRows());

    for (const [table, rows] of Object.entries(allTables(toDemoRows()))) {
      const keys = rows.map((row) =>
        "id" in row
          ? row.id
          : "combo_id" in row
            ? `${row.combo_id}/${row.product_id}`
            : `${row.product_id}/${row.group_id}`,
      );
      expect(new Set(keys).size, table).toBe(keys.length);
      for (const row of rows) {
        if (!("id" in row)) continue;
        expect(row.id, table).toMatch(
          /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
        );
      }
    }
  });

  test("marcam a demonstração e guardam só os ajustes que existem", () => {
    const { settings, slides } = toDemoRows();
    const pieces = demoShowcase.flatMap(({ ingredients }) => ingredients);

    expect(settings.is_demo).toBe(true);
    const saved = slides.flatMap(({ ingredients }) => ingredients as object[]);
    expect(saved.map((piece) => Object.keys(piece).sort())).toEqual(
      // Na linha, `image` vira path, width e height.
      pieces.map((piece) =>
        Object.keys(piece)
          .flatMap((key) =>
            key === "image" ? ["height", "path", "width"] : [key],
          )
          .sort(),
      ),
    );
    expect(pieces.length).toBeGreaterThan(0);
  });

  test("usam a foto do produto no slide que mostra a mesma", () => {
    for (const slide of toDemoRows().slides) {
      expect(slide.image_path).toBeNull();
    }
    const [first] = demoShowcase;
    const [own] = toDemoRows([
      { ...first, image: { src: "/images/outra.webp", width: 1, height: 2 } },
    ]).slides;
    expect(own).toMatchObject({ image_path: "outra.webp", image_height: 2 });
  });

  test("recusam botão para endereço que não existe", () => {
    const [first] = demoShowcase;
    const broken = {
      ...first,
      secondary: { label: "Ver", href: "/cardapio?categoria=sumiu" },
    };

    expect(() => toDemoRows([broken])).toThrow("/cardapio?categoria=sumiu");
  });
});
