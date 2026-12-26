// Os combos contra o banco local: as ações como o navegador as chama. De falso,
// só o que o Next e o navegador dariam: os cookies, o updateTag e o XMLHttpRequest.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import {
  deleteProduct,
  duplicateProduct,
  updateProduct,
} from "@/app/admin/(painel)/produtos/actions";
import {
  createCombo,
  deleteCombo,
  updateCombo,
} from "@/app/admin/(painel)/promocoes/combo-actions";
import { cacheTags } from "@/config/cache-tags";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { createClient } from "@/lib/supabase/server";
import type { ComboForm } from "@/lib/validations/combo";
import { photoUrl } from "@/services/db/shared-rows";
import { INVALID_INPUT } from "@/services/panel-save";
import { readPanelProducts } from "@/services/panel-products";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  serviceClient,
  sql,
} from "./local-supabase";

/** Os cookies do navegador da vez. */
const jar = vi.hoisted(() => new Map<string, string>());
const updateTag = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) =>
      value ? jar.set(name, value) : jar.delete(name),
  }),
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ updateTag }));

/** O bastante do XMLHttpRequest para o envio, por cima do `fetch`. */
class FetchRequest {
  upload = {};
  onload?: () => void;
  onerror?: () => void;
  status = 0;
  responseText = "";
  private method = "";
  private url = "";
  private headers: Record<string, string> = {};
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: FormData) {
    fetch(this.url, { method: this.method, headers: this.headers, body }).then(
      async (response) => {
        this.status = response.status;
        this.responseText = await response.text();
        this.onload?.();
      },
      () => this.onerror?.(),
    );
  }
}

type Account = Awaited<ReturnType<typeof createAccount>>;
type Cookies = [string, string][];

async function cookiesOf(client: Account): Promise<Cookies> {
  const { data } = await client.auth.getSession();
  jar.clear();
  const env = { url: local.url, publishableKey: local.publishableKey };
  const { supabase } = await createClient(env);
  const { error } = await supabase.auth.setSession(data.session!);
  if (error) throw error;
  // A gravação dos cookies vem de um evento, depois da resposta.
  await vi.waitFor(() => expect(jar.size).toBeGreaterThan(0));
  return [...jar];
}

function browseAs(cookies: Cookies) {
  jar.clear();
  for (const [name, value] of cookies) jar.set(name, value);
}

/** Vai na descrição de tudo o que o teste cria: é por ela que se limpa. */
const mark = `prova-${randomUUID().slice(0, 8)}`;
const own = {
  category: randomUUID(),
  burger: randomUUID(),
  drink: randomUUID(),
  other: randomUUID(),
  slide: randomUUID(),
};
const sent: string[] = [];
let admin: Cookies;

const form = (changes: Partial<ComboForm> = {}): ComboForm => ({
  name: `Combo ${mark}`,
  description: `Frase ${mark}`,
  categoryId: own.category,
  photo: null,
  priceCents: 4000,
  promoPriceCents: null,
  promoStartsAt: "",
  promoEndsAt: "",
  badge: "",
  sceneId: null,
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  items: [
    { productId: own.burger, quantity: 2 },
    { productId: own.drink, quantity: 1 },
  ],
  ...changes,
});

async function create(changes: Partial<ComboForm> = {}) {
  const result = await createCombo(form(changes));
  if (!result.ok) throw new Error(result.error);
  return result.data.id;
}

async function read(id: string) {
  return (await readPanelProducts()).products.find((product) => product.id === id);
}

/** Só as linhas do teste: o banco é dividido. */
const snapshot = () =>
  sql(`select json_build_array(
      (select json_agg(p order by p.id) from public.products as p where p.description like '%${mark}%'),
      (select json_agg(i order by i.combo_id, i.product_id) from public.combo_items as i
        join public.products as p on p.id = i.combo_id where p.description like '%${mark}%'));`);

async function send(bytes = "RIFF\0\0\0\0WEBPVP8 teste") {
  const blob = new Blob([new Uint8Array(Buffer.from(bytes, "latin1"))], { type: "image/webp" });
  const photo = await sendPhotoTo("produtos")(
    { blob, width: 10, height: 20, type: "image/webp" },
    { signal: new AbortController().signal, onProgress: () => {} },
  );
  sent.push(photo.path);
  return photo;
}

const exists = async (path: string) =>
  (await fetch(photoUrl(local.url, path), { cache: "no-store" })).status === 200;

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  vi.stubEnv("SUPABASE_SECRET_KEY", local.secretKey);
  vi.stubGlobal("XMLHttpRequest", FetchRequest);
  const simple = (id: string) =>
    `('${id}', '${own.category}', 'item-${id}', 'Item ${mark}', 'Frase ${mark}', 2000, false)`;
  sql(`insert into public.categories (id, slug, name, description, scene, is_active)
      values ('${own.category}', 'cat-${own.category}', 'Categoria ${mark}', 'Frase ${mark}', 'brasa', false);
    insert into public.products (id, category_id, slug, name, description, price_cents, is_active)
      values ${[own.burger, own.drink, own.other].map(simple).join(", ")};`);
  admin = await cookiesOf(await createAccount("admin"));
});

beforeEach(() => {
  browseAs(admin);
  updateTag.mockClear();
});

afterAll(async () => {
  sql(`delete from public.featured_slides where id = '${own.slide}';
    delete from public.products where kind = 'combo' and description like '%${mark}%';
    delete from public.products where description like '%${mark}%';
    delete from public.categories where id = '${own.category}';`);
  if (sent.length) {
    const { error } = await serviceClient().storage.from("cardapio").remove(sent);
    if (error) throw error;
  }
  await deleteAccounts();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("quem não é administrador não muda nada", () => {
  let id: string;
  beforeAll(async () => {
    browseAs(admin);
    id = await create({ name: `Trancado ${mark}` });
  });

  test.each([
    ["visitante", async (): Promise<Cookies> => []],
    ["conta comum", async () => cookiesOf(await createAccount())],
    [
      "ex-administrador",
      async () => {
        const client = await createAccount("admin");
        const cookies = await cookiesOf(client);
        await removeRole(client);
        return cookies;
      },
    ],
  ])("%s", async (_, signIn) => {
    const cookies = await signIn();
    const was = snapshot();
    browseAs(cookies);
    updateTag.mockClear();

    for (const result of [
      await createCombo(form()),
      await updateCombo(id, form({ name: "Invadido" })),
      await deleteCombo(id),
    ]) {
      expect(result).toEqual({ ok: false, error: SESSION_EXPIRED });
    }
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("administrador", () => {
  test("cria com os itens na ordem e ignora kind", async () => {
    const items = [
      { productId: own.drink, quantity: 20 },
      { productId: own.burger.toUpperCase(), quantity: 1 },
    ];
    const result = await createCombo({ ...form({ name: `Ceia ${mark}`, items }), kind: "simple" } as ComboForm);

    expect(result).toMatchObject({ ok: true });
    const id = result.ok ? result.data.id : "";
    expect(await read(id)).toMatchObject({
      slug: `ceia-${mark}`,
      kind: "combo",
      groupIds: [],
      comboItems: [items[0], { productId: own.burger, quantity: 1 }],
    });
    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.catalog);
  });

  test("edita os itens e a promoção sem mudar o endereço, também com o id em maiúsculas", async () => {
    const id = await create({ name: `Antes ${mark}` });
    const changed = form({
      name: `Depois ${mark}`,
      items: [{ productId: own.other, quantity: 3 }],
      promoPriceCents: 3000,
      promoEndsAt: "2026-12-31T23:59",
    });

    expect(await updateCombo(id.toUpperCase(), changed)).toEqual({ ok: true, data: null });

    expect(await read(id)).toMatchObject({
      slug: `antes-${mark}`,
      name: `Depois ${mark}`,
      promoPriceCents: 3000,
      comboItems: changed.items,
    });
  });

  test("tudo ou nada: item inexistente, combo dentro de combo e categoria que sumiu", async () => {
    const inner = await create();
    const id = await create();
    const was = snapshot();
    updateTag.mockClear();
    const items = (productId: string) => [
      { productId: own.other, quantity: 5 },
      { productId, quantity: 1 },
    ];
    const gone = { ok: false, error: "Um dos produtos não existe mais. Recarregue a página.", field: "items" };
    const nested = { ok: false, error: "Um combo não pode ter outro combo dentro.", field: "items" };

    for (const [productId, refused] of [
      [randomUUID(), gone],
      [inner, nested],
      [inner.toUpperCase(), nested],
    ] as const) {
      expect(await createCombo(form({ items: items(productId) }))).toEqual(refused);
      expect(await updateCombo(id, form({ name: "Outro", items: items(productId) }))).toEqual(refused);
    }
    // O combo dentro dele mesmo.
    expect(await updateCombo(id, form({ items: items(id.toUpperCase()) }))).toEqual(nested);
    expect(await createCombo(form({ categoryId: randomUUID() }))).toMatchObject({ field: "categoryId" });
    expect(
      await updateCombo(id, form({ items: [...items(own.burger), { productId: own.burger.toUpperCase(), quantity: 1 }] })),
    ).toMatchObject({ ok: false, field: "items" });

    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("cada tela recusa o cadastro da outra", async () => {
    const id = await create();
    const was = snapshot();
    updateTag.mockClear();
    const gone = { ok: false, error: "Este combo não existe mais. Recarregue a página." };

    expect(await updateCombo(own.burger, form({ items: [{ productId: own.drink, quantity: 1 }] }))).toEqual(gone);
    expect(await deleteCombo(own.burger)).toEqual({ ok: false, error: "Este produto não é um combo." });
    expect(await updateProduct(id, { ...form(), groupIds: [] })).toMatchObject({ ok: false });
    expect(await duplicateProduct(id)).toMatchObject({ ok: false });
    expect(await deleteProduct(id)).toMatchObject({ ok: false });

    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("apaga com os itens, o slide perde o destino, e apagar de novo dá certo", async () => {
    const id = await create();
    sql(`insert into public.featured_slides (id, product_id, eyebrow, title, description, primary_label, scene, is_active)
      values ('${own.slide}', '${id}', 'Prova', array['Prova'], 'Prova', 'Ver', 'brasa', false);`);

    expect(await deleteCombo(id)).toEqual({ ok: true, data: null });

    expect(await read(id)).toBeUndefined();
    expect(sql(`select count(*) from public.combo_items where combo_id = '${id}';`)).toBe("0");
    expect(sql(`select product_id is null from public.featured_slides where id = '${own.slide}';`)).toBe("t");
    expect(await deleteCombo(id)).toEqual({ ok: true, data: null });
    expect(await updateCombo(id, form())).toMatchObject({ ok: false });
  });

  test("a foto antiga só sai depois de gravar, e a que outro usa fica", async () => {
    const old = await send();
    const id = await create({ photo: old });
    const next = await send();

    // Recusado pelo banco: a antiga fica.
    const broken = form({ photo: next, items: [{ productId: randomUUID(), quantity: 1 }] });
    expect(await updateCombo(id, broken)).toMatchObject({ ok: false, field: "items" });
    expect(await exists(old.path)).toBe(true);

    const other = await create({ photo: old });
    expect(await updateCombo(id, form({ photo: next }))).toEqual({ ok: true, data: null });
    expect(await exists(old.path)).toBe(true);

    await deleteCombo(other);
    expect(await exists(old.path)).toBe(false);
    await deleteCombo(id);
    expect(await exists(next.path)).toBe(false);
  });

  test("entrada torta é recusada sem mudar nada", async () => {
    const id = await create();
    const was = snapshot();
    updateTag.mockClear();
    const wrong = <T,>(value: unknown) => value as T;

    for (const input of [null, [], "texto", {}]) {
      expect(await createCombo(wrong(input))).toMatchObject({ ok: false });
      expect(await updateCombo(id, wrong(input))).toMatchObject({ ok: false });
    }
    expect(await updateCombo("não é uuid", form())).toEqual({ ok: false, error: INVALID_INPUT });
    expect(await deleteCombo(wrong([id]))).toEqual({ ok: false, error: INVALID_INPUT });
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
