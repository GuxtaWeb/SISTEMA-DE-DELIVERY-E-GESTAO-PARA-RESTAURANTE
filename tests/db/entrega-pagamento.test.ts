// Pagamento, entrega e regiões pela API: quem não é administrador não grava nem lê o Pix, e o que
// os schemas gravam vale igual na loja e no banco. Só no banco local, e no fim ele volta ao que era.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { quoteDelivery } from "@/lib/calculations/delivery";
import { findZoneOverlaps } from "@/lib/calculations/zone-overlaps";
import { pixKeyOf } from "@/lib/pix/key";
import { deliverySchema, zoneSchema } from "@/lib/validations/delivery";
import { paymentSchema } from "@/lib/validations/payment";
import { toRestaurant } from "@/services/db/restaurant-rows";
import { saveDelivery, savePayment } from "@/services/settings";
import { Constants } from "@/types/database";
import type { PixKeyType, ZoneForm } from "@/types/settings";
import {
  createAccount,
  deleteAccounts,
  removeRole,
  sql,
  visitorClient,
} from "./local-supabase";

const COLUMNS = `payments, pix_key, pix_name, pix_city, pix_key_type, accepts_pickup,
  city_cep_ranges, default_fee_cents, default_min_order_cents`;

/** O que já existia, para devolver no fim. */
const original = sql("select to_jsonb(t) from public.restaurant_settings t;");

/** Toda região daqui nasce com um destes, e só elas são apagadas. */
const own: string[] = [];
const newId = (): string => {
  const id = randomUUID();
  own.push(id);
  return id;
};
const ownList = () => own.map((id) => `'${id}'`).join(",");

const literal = (value: unknown) => `$json$${JSON.stringify(value)}$json$::jsonb`;

afterAll(async () => {
  try {
    sql(`begin;
      ${own.length ? `delete from public.delivery_zones where id in (${ownList()});` : ""}
      update public.restaurant_settings set (${COLUMNS}) =
        (select ${COLUMNS}
          from jsonb_populate_record(null::public.restaurant_settings, $json$${original}$json$));
      commit;`);
  } finally {
    await deleteAccounts();
  }
});

async function formerAdmin() {
  const client = await createAccount("admin");
  await removeRole(client);
  return client;
}

/** Valores que o repositório já usa de exemplo. */
const KEYS: Record<PixKeyType, string> = {
  cpf: "11900000083",
  cnpj: "00.038.166/0001-05",
  phone: "(61) 91234-5678",
  email: "Fulano_da_Silva.Recebedor@Example.com",
  random: "123E4567-E12B-12D1-A456-426655440000",
};

describe("quem não é administrador", () => {
  const zoneId = newId();

  beforeAll(() => {
    sql(`insert into public.delivery_zones (id, name, is_active)
        values ('${zoneId}', 'Prova trancada', false);
      update public.restaurant_settings set pix_key_type = 'random',
        pix_key = '${KEYS.random.toLowerCase()}', pix_name = 'Fulano de Tal', pix_city = 'BRASILIA';`);
  });

  const snapshot = () =>
    sql(`select jsonb_build_object(
      'settings', (select to_jsonb(t) from public.restaurant_settings t),
      'zones', (select jsonb_agg(to_jsonb(t) order by t.id) from public.delivery_zones t
        where t.id in (${ownList()})));`);

  test.each([
    ["visitante", async () => visitorClient()],
    ["conta comum", () => createAccount()],
    ["ex-administrador", formerAdmin],
  ])("%s não grava pagamento, entrega nem região", async (_, connect) => {
    const client = await connect();
    const before = snapshot();
    // Recusado, ou a RLS não mostra linha nenhuma: o serviço trata os dois.
    const refused = ({ data, error }: { data: unknown; error: { code: string } | null }) => {
      if (error) expect(error.code).toBe("42501");
      else expect(data).toEqual([]);
    };

    for (const values of [
      { payments: ["cash" as const] },
      { pix_key: null, pix_key_type: null },
      { pix_name: "Invasor", pix_city: "Invasao" },
      { accepts_pickup: false },
      { city_cep_ranges: [] },
      { default_fee_cents: 1, default_min_order_cents: 1 },
    ]) {
      refused(await client.from("restaurant_settings").update(values).eq("id", true).select("id"));
    }

    const insert = await client.from("delivery_zones").insert({ id: newId(), name: "Invadida" });
    expect(insert.error?.code).toBe("42501");
    for (const values of [{ name: "Invadida" }, { is_active: true }]) {
      refused(await client.from("delivery_zones").update(values).eq("id", zoneId).select("id"));
    }
    refused(await client.from("delivery_zones").delete().eq("id", zoneId).select("id"));
    const sort = await client.rpc("save_sort_order", { target: "delivery_zones", ids: [zoneId] });
    expect(sort.error?.code).toBe("42501");

    expect(snapshot()).toBe(before);
  });

  test.each(["pix_key", "pix_name", "pix_city", "pix_key_type"])(
    "o visitante não lê %s",
    async (column) => {
      const { data, error } = await visitorClient().from("restaurant_settings").select(column);
      expect(error?.code).toBe("42501");
      expect(data).toBeNull();
    },
  );
});

describe("o que os schemas gravam", () => {
  let admin: Awaited<ReturnType<typeof createAccount>>;
  beforeAll(async () => {
    admin = await createAccount("admin");
  });

  test.each(Constants.public.Enums.pix_key_type)(
    "a chave do tipo %s é aceita com ele e recusada com outro",
    async (kind) => {
      const values = paymentSchema.parse({
        pix: true,
        cash: true,
        card: false,
        pixKeyType: kind,
        pixKey: KEYS[kind],
        pixName: "Fulano de Tal",
        pixCity: "Brasília",
      });
      expect(values.pix_key).toBe(pixKeyOf(kind, KEYS[kind]));
      expect(await savePayment(admin, values)).toMatchObject({
        pixKeyType: kind,
        pixKey: values.pix_key,
      });

      for (const other of Constants.public.Enums.pix_key_type) {
        if (other === kind) continue;
        const { error } = await admin
          .from("restaurant_settings")
          .update({ pix_key_type: other, pix_key: values.pix_key })
          .eq("id", true)
          .select("id");
        expect(error?.code, other).toBe("23514");
      }
    },
  );

  test("a loja e private.find_zone respondem igual, com regiões que se cruzam", async () => {
    // CEPs do fim da tabela, longe das regiões que já existem.
    const delivery = deliverySchema.parse({
      acceptsPickup: true,
      cityCepRanges: [{ from: "99000-000", to: "99099-999" }],
      defaultFeeCents: 900,
      defaultMinOrderCents: 2000,
    });
    expect(await saveDelivery(admin, delivery)).toMatchObject({ defaultFeeCents: 900 });

    const form = (name: string, changes: Partial<ZoneForm>): ZoneForm => ({
      name,
      neighborhoods: "",
      cepRanges: [],
      feeCents: null,
      minOrderCents: null,
      etaMinutes: "",
      isActive: true,
      ...changes,
    });
    const range = (from: string, to = "") => ({ from, to });
    const forms = [
      form("Prova larga", {
        cepRanges: [range("99000-000", "99000-900"), range("99000-300", "99000-310")],
        neighborhoods: "Jd. da Prova\nVl. Repetida",
        feeCents: 0,
      }),
      form("Prova estreita", {
        cepRanges: [range("99000-200", "99000-500")],
        neighborhoods: "Jardim da Prova",
        minOrderCents: 100,
      }),
      form("Prova gêmea", {
        cepRanges: [range("99000-200", "99000-500")],
        neighborhoods: "vila repetida",
        etaMinutes: "30",
      }),
      form("Prova inativa", { cepRanges: [range("99000-250")], isActive: false }),
    ];
    const ids = forms.map(() => newId());
    const { error } = await admin.from("delivery_zones").insert(
      forms.map((typed, n) => ({ ...zoneSchema.parse(typed), id: ids[n], sort_order: 1000 + n })),
    );
    expect(error).toBeNull();

    const rows = JSON.parse(
      sql(`select jsonb_build_object(
        'settings', (select to_jsonb(t) from public.restaurant_settings t),
        'hours', '[]'::jsonb,
        'zones', (select jsonb_agg(to_jsonb(t)) from public.delivery_zones t));`),
    ) as Parameters<typeof toRestaurant>[0];
    const area = toRestaurant(rows).delivery;

    const addresses = [
      ...["99000000", "99000199", "99000200", "99000250", "99000300", "99000305", "99000311",
        "99000500", "99000501", "99000900", "99000901", "99100000"]
        .map((cep) => ({ cep, neighborhood: "" })),
      ...["jardim da prova", "JD. DA PROVA", "Vila Repetida", "Lugar nenhum"].flatMap(
        (neighborhood) => ["99050000", "99100000"].map((cep) => ({ cep, neighborhood })),
      ),
    ];
    const find = (list: typeof addresses) =>
      JSON.parse(
        sql(`select jsonb_agg(to_jsonb(z) order by n)
          from jsonb_array_elements(${literal(list)}) with ordinality as t (a, n)
          left join lateral private.find_zone(a ->> 'cep', a ->> 'neighborhood') as z on true;`),
      ) as ({ id: string } | null)[];

    expect(find(addresses)).toEqual(
      addresses.map((address) => {
        const quote = quoteDelivery(area, address);
        return quote.status === "served"
          ? { id: quote.zoneId, name: quote.zoneName, fee_cents: quote.feeCents, min_order_cents: quote.minOrderCents }
          : null;
      }),
    );

    // Os cruzamentos da tela, só entre duas, dizem o vencedor do banco.
    const overlaps = findZoneOverlaps(area.zones.filter((zone) => ids.slice(0, 2).includes(zone.id)));
    expect(overlaps.length).toBeGreaterThan(2);
    const alone = overlaps.flatMap((overlap) =>
      overlap.kind === "neighborhood"
        ? [{ cep: "99050000", neighborhood: overlap.name, winnerId: overlap.winnerId }]
        : [],
    );
    expect(find(alone).map((found) => found?.id)).toEqual(alone.map((item) => item.winnerId));
  });
});
