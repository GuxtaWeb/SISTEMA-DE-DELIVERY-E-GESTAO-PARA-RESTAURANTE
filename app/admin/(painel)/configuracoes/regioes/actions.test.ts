import { beforeEach, expect, test, vi } from "vitest";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { INVALID_INPUT } from "@/services/panel-save";
import type { ZoneForm } from "@/types/settings";
import { createZone, deleteZone, setZoneActive, sortZones, updateZone } from "./actions";

const fake = vi.hoisted(() => ({
  getAdmin: vi.fn(),
  updateTag: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("next/cache", () => ({ updateTag: fake.updateTag }));
vi.mock("@/services/auth", () => ({ getAdmin: fake.getAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: fake.createClient }));
vi.mock("@/lib/supabase/env", () => ({
  getSupabaseEnv: () => ({ url: "https://exemplo.supabase.co" }),
}));

const ID = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const LAST =
  "Esta é a única região ativa, e a retirada está desligada. Ligue a retirada ou ative outra região antes.";

const form: ZoneForm = {
  name: "Norte",
  neighborhoods: "Centro",
  cepRanges: [],
  feeCents: null,
  minOrderCents: null,
  etaMinutes: "",
  isActive: false,
};

/** O banco de mentira: o que há nele e o que se pediu para gravar. */
let db: { pickup: boolean; active: string[]; found: boolean };
const writes: unknown[][] = [];

function query(table: string) {
  let write: unknown[] | null = null;
  let columns = "";
  const answer = () => {
    if (write) {
      writes.push(write);
      return { data: db.found ? [{ id: ID }] : [], error: null };
    }
    if (table === "restaurant_settings") {
      return { data: { accepts_pickup: db.pickup }, error: null };
    }
    if (columns === "sort_order") return { data: [{ sort_order: 4 }], error: null };
    return { data: db.active.map((id) => ({ id })), error: null };
  };
  const chain = {
    select: (wanted: string) => ((columns = wanted), chain),
    insert: (row: unknown) => ((write = ["insert", row]), chain),
    update: (row: unknown) => ((write = ["update", row]), chain),
    delete: () => ((write = ["delete"]), chain),
    eq: () => chain,
    single: () =>
      Promise.resolve(write ? (answer(), { data: { id: ID }, error: null }) : answer()),
    then: (done: (value: unknown) => unknown) => Promise.resolve(answer()).then(done),
  };
  return chain;
}

const rpc = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  writes.length = 0;
  db = { pickup: false, active: [ID], found: true };
  rpc.mockResolvedValue({ error: null });
  fake.getAdmin.mockResolvedValue({ id: "1", email: "" });
  fake.createClient.mockResolvedValue({ supabase: { from: query, rpc } });
});

const shut = [
  ["editar", () => updateZone(ID, form)],
  ["desativar", () => setZoneActive(ID, false)],
  ["apagar", () => deleteZone(ID)],
] as const;

test.each(shut)("%s a última ativa sem retirada é recusado", async (_, act) => {
  expect(await act()).toMatchObject({ ok: false, error: LAST });
  expect(writes).toEqual([]);
  expect(fake.updateTag).not.toHaveBeenCalled();
});

test("o id em maiúsculas é a mesma região", async () => {
  const id = "abcdef00-0000-4000-8000-000000000001";
  db.active = [id];

  for (const result of [
    await updateZone(id.toUpperCase(), form),
    await setZoneActive(id.toUpperCase(), false),
    await deleteZone(id.toUpperCase()),
  ]) {
    expect(result).toMatchObject({ ok: false, error: LAST });
  }
  expect(writes).toEqual([]);
});

test.each(shut)("%s passa com retirada ou com outra ativa", async (_, act) => {
  db.pickup = true;
  expect(await act()).toMatchObject({ ok: true });

  db = { pickup: false, active: [ID, OTHER], found: true };
  expect(await act()).toMatchObject({ ok: true });

  db.active = [OTHER];
  expect(await act()).toMatchObject({ ok: true });
  expect(writes).toHaveLength(3);
  expect(fake.updateTag).toHaveBeenCalledWith("entrega");
});

test("a recusa do editor aponta o campo, e manter ativa não é recusado", async () => {
  expect(await updateZone(ID, form)).toMatchObject({ field: "isActive" });
  expect(await updateZone(ID, { ...form, isActive: true })).toEqual({ ok: true, data: null });
});

test("a nova vai para o fim da lista, mesmo desativada", async () => {
  expect(await createZone(form)).toEqual({ ok: true, data: { id: ID } });
  expect(writes[0]).toMatchObject(["insert", { name: "Norte", sort_order: 5 }]);
  expect(fake.updateTag).toHaveBeenCalledExactlyOnceWith("entrega");
});

test("região que já saiu avisa; apagar de novo é ok", async () => {
  db = { pickup: true, active: [], found: false };
  const gone = { ok: false, error: expect.stringContaining("não existe mais") };

  expect(await updateZone(ID, form)).toMatchObject(gone);
  expect(await setZoneActive(ID, true)).toMatchObject(gone);
  expect(await deleteZone(ID)).toEqual({ ok: true, data: null });
});

test("a ordem vai para save_sort_order, e lista velha avisa", async () => {
  expect(await sortZones([ID, OTHER])).toEqual({ ok: true, data: null });
  expect(rpc).toHaveBeenCalledWith("save_sort_order", {
    target: "delivery_zones",
    ids: [ID, OTHER],
  });

  rpc.mockResolvedValue({ error: { code: "P0002" } });
  expect(await sortZones([ID])).toMatchObject({
    ok: false,
    error: expect.stringContaining("outro aparelho"),
  });
});

test("sem administrador ou com entrada torta, nada é gravado", async () => {
  expect(await updateZone("x", form)).toEqual({ ok: false, error: INVALID_INPUT });
  expect(await setZoneActive("x", true)).toEqual({ ok: false, error: INVALID_INPUT });
  expect(await deleteZone("x")).toEqual({ ok: false, error: INVALID_INPUT });

  fake.getAdmin.mockResolvedValue(null);
  for (const result of [await createZone(form), await sortZones([ID])]) {
    expect(result).toEqual({ ok: false, error: SESSION_EXPIRED });
  }
  expect(writes).toEqual([]);
  expect(rpc).not.toHaveBeenCalled();
});
