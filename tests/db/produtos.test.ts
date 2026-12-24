// Os produtos contra o banco local: as ações como o navegador as chama. De falso,
// só o que o Next e o navegador dariam: os cookies, o updateTag e o XMLHttpRequest.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import {
  createProduct,
  deleteProduct,
  duplicateProduct,
  setProductAvailable,
  setProductVisible,
  sortProducts,
  updateProduct,
} from "@/app/admin/(painel)/produtos/actions";
import { cacheTags } from "@/config/cache-tags";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { NOT_A_PHOTO } from "@/lib/photos/photo-rules";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { createClient } from "@/lib/supabase/server";
import type { ProductForm } from "@/lib/validations/product";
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
  visitorClient,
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
  groups: [randomUUID(), randomUUID()],
  combo: randomUUID(),
  slide: randomUUID(),
  order: randomUUID(),
};
const sent: string[] = [];
let admin: Cookies;

const form = (changes: Partial<ProductForm> = {}): ProductForm => ({
  name: `Produto ${mark}`,
  description: `Frase ${mark}`,
  categoryId: own.category,
  photo: null,
  priceCents: 2000,
  promoPriceCents: null,
  promoStartsAt: "",
  promoEndsAt: "",
  badge: "",
  sceneId: null,
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  groupIds: [],
  ...changes,
});

async function create(changes: Partial<ProductForm> = {}) {
  const result = await createProduct(form(changes));
  if (!result.ok) throw new Error(result.error);
  return result.data.id;
}

async function duplicate(id: string) {
  const result = await duplicateProduct(id);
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
      (select json_agg(l order by l.product_id, l.group_id) from public.product_option_group_links as l
        join public.products as p on p.id = l.product_id where p.description like '%${mark}%'));`);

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

function addCombo(item: string, name: string) {
  sql(`begin;
    insert into public.products (id, category_id, slug, name, description, price_cents, kind, is_active)
      values ('${own.combo}', '${own.category}', 'combo-${own.combo}', '${name}', 'Frase ${mark}', 100, 'combo', false);
    insert into public.combo_items (combo_id, product_id, quantity) values ('${own.combo}', '${item}', 1);
    commit;`);
}

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  vi.stubEnv("SUPABASE_SECRET_KEY", local.secretKey);
  vi.stubGlobal("XMLHttpRequest", FetchRequest);
  const [first, second] = own.groups;
  sql(`insert into public.categories (id, slug, name, description, scene, is_active)
      values ('${own.category}', 'cat-${own.category}', 'Categoria ${mark}', 'Frase ${mark}', 'brasa', false);
    insert into public.product_option_groups (id, name, kind, min_select, max_select)
      values ('${first}', 'Grupo 1 ${mark}', 'extra', 0, 1), ('${second}', 'Grupo 2 ${mark}', 'extra', 0, 1);`);
  admin = await cookiesOf(await createAccount("admin"));
});

beforeEach(() => {
  browseAs(admin);
  updateTag.mockClear();
});

afterAll(async () => {
  sql(`delete from public.orders where id = '${own.order}';
    delete from public.featured_slides where id = '${own.slide}';
    delete from public.products where kind = 'combo' and description like '%${mark}%';
    delete from public.products where description like '%${mark}%';
    delete from public.product_option_groups where name like '%${mark}';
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
    id = await create({ name: `Trancado ${mark}`, groupIds: [own.groups[0]] });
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
      await createProduct(form()),
      await updateProduct(id, form({ name: "Invadido" })),
      await setProductAvailable(id, false),
      await setProductVisible(id, false),
      await sortProducts([id]),
      await deleteProduct(id),
      await duplicateProduct(id),
    ]) {
      expect(result).toEqual({ ok: false, error: SESSION_EXPIRED });
    }
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("administrador", () => {
  test("cria com todos os campos e ignora kind e o que não é do formulário", async () => {
    const [first, second] = own.groups;
    const input = form({ name: `Pão ${mark}`, groupIds: [second, first] });
    const extra = { ...input, kind: "combo", accepts: true, sort_order: -9 };

    const result = await createProduct(extra);

    expect(result).toMatchObject({ ok: true });
    const id = result.ok ? result.data.id : "";
    expect(await read(id)).toMatchObject({
      slug: `pao-${mark}`,
      kind: "simple",
      sceneId: null,
      photo: null,
      badge: null,
      promoStartsAt: null,
      groupIds: [second, first],
      comboNames: [],
      slideCount: 0,
    });
    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.catalog);
  });

  test("edita sem mudar o endereço, com a data no fuso do restaurante", async () => {
    const id = await create({ name: `Antes ${mark}` });
    updateTag.mockClear();
    const changed = form({
      name: `Depois ${mark}`,
      promoPriceCents: 1500,
      promoStartsAt: "2026-12-24T18:00",
      promoEndsAt: "2026-12-31T23:59",
      badge: "Novo",
      sceneId: "mare",
      groupIds: [own.groups[0]],
    });

    expect(await updateProduct(id, changed)).toEqual({ ok: true, data: null });

    expect(await read(id)).toMatchObject({ slug: `antes-${mark}`, name: `Depois ${mark}`, badge: "Novo" });
    expect(
      sql(`select p.promo_starts_at = timestamp '2026-12-24 18:00' at time zone s.time_zone
          and p.promo_ends_at = timestamp '2026-12-31 23:59' at time zone s.time_zone
        from public.products as p, public.restaurant_settings as s where p.id = '${id}';`),
    ).toBe("t");
    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.catalog);

    // Sem promocional, as datas saem.
    await updateProduct(id, { ...changed, promoPriceCents: null });
    expect(await read(id)).toMatchObject({ promoStartsAt: null, promoEndsAt: null });
  });

  test("promocional igual ou maior é recusado", async () => {
    const id = await create();
    const was = snapshot();
    updateTag.mockClear();

    for (const promoPriceCents of [2000, 2001]) {
      const refused = { ok: false, field: "promoPriceCents" };
      expect(await createProduct(form({ promoPriceCents }))).toMatchObject(refused);
      expect(await updateProduct(id, form({ promoPriceCents }))).toMatchObject(refused);
    }
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("categoria ou grupo que sumiu", async () => {
    const was = snapshot();

    expect(await createProduct(form({ categoryId: randomUUID() }))).toEqual({
      ok: false,
      error: "Esta categoria não existe mais. Escolha outra.",
      field: "categoryId",
    });
    expect(await createProduct(form({ groupIds: [randomUUID()] }))).toEqual({
      ok: false,
      error: "Um dos grupos de opções não existe mais. Recarregue a página.",
      field: "groupIds",
    });
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("alterna disponível e visível, também no combo", async () => {
    const id = await create();
    addCombo(id, `Combo alternado ${mark}`);

    for (const target of [id, own.combo]) {
      expect(await setProductAvailable(target, false)).toEqual({ ok: true, data: null });
      expect(await setProductVisible(target, false)).toEqual({ ok: true, data: null });
      expect(await read(target)).toMatchObject({ isActive: false, isAvailable: false });
    }
    const seen = await visitorClient().from("products").select("id").eq("id", id);
    expect(seen.data).toEqual([]);

    expect(await updateProduct(own.combo, form())).toMatchObject({ ok: false });
    expect(await duplicateProduct(own.combo)).toMatchObject({ ok: false });
    expect(await deleteProduct(own.combo)).toEqual({ ok: false, error: "Este combo não se apaga aqui." });
    expect(await read(own.combo)).toMatchObject({ kind: "combo" });
    sql(`delete from public.products where id = '${own.combo}';`);
  });

  test("ordena, e lista velha não ordena", async () => {
    const ids = [await create(), await create(), await create()];
    const places = async () =>
      (await readPanelProducts()).products.map(({ id }) => id).filter((id) => ids.includes(id));
    const reversed = ids.toReversed();

    expect(await sortProducts(reversed)).toEqual({ ok: true, data: null });
    expect(await places()).toEqual(reversed);

    const was = snapshot();
    expect(await sortProducts([ids[0], randomUUID()])).toEqual({
      ok: false,
      error: "A lista mudou em outro aparelho. Recarregue a página.",
    });
    expect(snapshot()).toBe(was);
  });

  test("apaga; a que já saiu dá certo apagar de novo", async () => {
    const id = await create();

    expect(await deleteProduct(id)).toEqual({ ok: true, data: null });
    expect(await read(id)).toBeUndefined();
    expect(await deleteProduct(id)).toEqual({ ok: true, data: null });
    const gone = { ok: false, error: "Este produto não existe mais. Recarregue a página." };
    expect(await updateProduct(id, form())).toEqual(gone);
    expect(await setProductVisible(id, true)).toEqual(gone);
    expect(await duplicateProduct(id)).toEqual(gone);
  });

  test("em combo não apaga, e diz o nome dele", async () => {
    const id = await create();
    addCombo(id, `Combo Família ${mark}`);
    sql(`insert into public.featured_slides (id, product_id, eyebrow, title, description, primary_label, scene, is_active)
      values ('${own.slide}', '${id}', 'Prova', array['Prova'], 'Prova', 'Ver', 'brasa', false);`);
    expect(await read(id)).toMatchObject({ comboNames: [`Combo Família ${mark}`], slideCount: 1 });
    updateTag.mockClear();

    expect(await deleteProduct(id)).toEqual({
      ok: false,
      error: `Faz parte do combo Combo Família ${mark}, por isso não dá para apagar. Tire-o do combo ou apague o combo antes.`,
    });

    expect(await read(id)).toBeDefined();
    expect(updateTag).not.toHaveBeenCalled();
    sql(`delete from public.featured_slides where id = '${own.slide}';
      delete from public.products where id = '${own.combo}';`);
  });

  test("o pedido antigo não muda ao editar e apagar", async () => {
    const id = await create();
    sql(`begin;
      insert into public.orders (id, idempotency_key, customer_name, customer_phone, fulfillment,
          subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method)
        values ('${own.order}', '${randomUUID()}', 'Cliente de prova', '11987654321', 'pickup',
          2000, 0, 0, 2000, 'cash');
      insert into public.order_items (order_id, product_id, name, unit_price_cents, unit_discount_cents, quantity)
        values ('${own.order}', '${id}', 'Nome vendido', 2000, 0, 1);
      commit;`);
    const item = () =>
      sql(`select format('%s|%s|%s', name, unit_price_cents, quantity)
        from public.order_items where order_id = '${own.order}';`);

    await updateProduct(id, form({ name: `Outro ${mark}`, priceCents: 9000 }));
    expect(item()).toBe("Nome vendido|2000|1");
    expect(await deleteProduct(id)).toEqual({ ok: true, data: null });
    expect(item()).toBe("Nome vendido|2000|1");
    sql(`delete from public.orders where id = '${own.order}';`);
  });

  test("duplica escondido; a foto dividida só sai quando ninguém usa", async () => {
    const photo = await send();
    const [first, second] = own.groups;
    const long = `${"n".repeat(60 - mark.length)}${mark}`;
    const id = await create({ name: long, photo, groupIds: [second, first], badge: "Novo" });
    updateTag.mockClear();

    const copy = await duplicate(id);
    const other = await duplicate(id);

    const original = (await read(id))!;
    expect(await read(copy)).toMatchObject({
      name: `${long.slice(0, 52)} (cópia)`,
      photo: original.photo,
      groupIds: [second, first],
      badge: "Novo",
      isActive: false,
    });
    expect((await read(other))!.slug).not.toBe((await read(copy))!.slug);
    expect(updateTag).toHaveBeenCalledTimes(2);

    // Trocar a foto de uma cópia e apagar a outra não tiram a do original.
    const next = await send();
    await updateProduct(copy, form({ photo: next }));
    await deleteProduct(other);
    expect(await exists(photo.path)).toBe(true);

    await deleteProduct(id);
    expect(await exists(photo.path)).toBe(false);
    expect(await exists(next.path)).toBe(true);
  });

  test("trocar a foto apaga a antiga", async () => {
    const old = await send();
    const id = await create({ photo: old });
    const next = await send();

    expect(await updateProduct(id, form({ photo: next }))).toEqual({ ok: true, data: null });

    expect(await exists(old.path)).toBe(false);
    expect(await exists(next.path)).toBe(true);
    expect((await read(id))!.photo).toMatchObject({ path: next.path, width: 10, height: 20 });
  });

  test("arquivo falso é recusado ao salvar, e nada é gravado", async () => {
    const id = await create();
    const fake = await send("<html><script>alert(1)</script></html>");
    const was = snapshot();
    updateTag.mockClear();
    const refused = { ok: false, error: NOT_A_PHOTO, field: "photo" };

    expect(await createProduct(form({ photo: fake }))).toEqual(refused);
    expect(await updateProduct(id, form({ photo: fake }))).toEqual(refused);

    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("entrada torta é recusada sem mudar nada", async () => {
    const id = await create();
    const was = snapshot();
    updateTag.mockClear();
    const wrong = <T,>(value: unknown) => value as T;

    for (const input of [null, [], "texto", {}]) {
      expect(await createProduct(wrong(input))).toMatchObject({ ok: false });
      expect(await updateProduct(id, wrong(input))).toMatchObject({ ok: false });
    }
    for (const result of [
      await updateProduct("não é uuid", form()),
      await setProductAvailable(id, wrong("false")),
      await setProductVisible(wrong(null), false),
      await sortProducts(wrong(null)),
      await deleteProduct(wrong([id])),
      await duplicateProduct("não é uuid"),
    ]) {
      expect(result).toEqual({ ok: false, error: INVALID_INPUT });
    }
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
