// As categorias contra o banco local: as ações como o navegador as chama. De
// falso, só o que o Next daria: os cookies e o updateTag.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import {
  createCategory,
  deleteCategory,
  setCategoryVisible,
  sortCategories,
  updateCategory,
} from "@/app/admin/(painel)/categorias/actions";
import { cacheTags } from "@/config/cache-tags";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { createClient } from "@/lib/supabase/server";
import type { CategoryForm } from "@/lib/validations/category";
import { readPanelCategories } from "@/services/panel-categories";
import { INVALID_INPUT } from "@/services/panel-save";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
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

/** Vai na frase de tudo o que o teste cria: é por ela que se limpa. */
const mark = `prova-${randomUUID().slice(0, 8)}`;
const form = (changes: Partial<CategoryForm> = {}): CategoryForm => ({
  name: `Categoria ${mark}`,
  description: `Frase ${mark}`,
  sceneId: "brasa",
  isActive: true,
  ...changes,
});

const own = { products: [] as string[], slides: [randomUUID(), randomUUID()] };
/** A ordem de quem já estava no banco. */
let before: string;
let admin: Cookies;

async function create(changes: Partial<CategoryForm> = {}) {
  const result = await createCategory(form(changes));
  if (!result.ok) throw new Error(result.error);
  return result.data.id;
}

async function read(id: string) {
  return (await readPanelCategories()).find((category) => category.id === id);
}

const snapshot = () =>
  sql("select coalesce(json_agg(c order by id), '[]') from public.categories as c;");

function addProduct(category: string) {
  const id = randomUUID();
  own.products.push(id);
  sql(`insert into public.products (id, category_id, slug, name, description, price_cents, is_active)
    values ('${id}', '${category}', 'prova-${id}', 'Prato de prova', 'Prova', 100, false);`);
}

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  before = sql(`select coalesce(json_agg(json_build_object('id', id, 'sort_order', sort_order)), '[]')
    from public.categories;`);
  admin = await cookiesOf(await createAccount("admin"));
});

beforeEach(() => {
  browseAs(admin);
  updateTag.mockClear();
});

afterAll(async () => {
  const list = (ids: string[]) => ids.map((id) => `'${id}'`).join(",") || "null";
  sql(`delete from public.featured_slides where id in (${list(own.slides)});
    delete from public.products where id in (${list(own.products)});
    delete from public.categories where description like '%${mark}%';
    update public.categories as c set sort_order = b.sort_order
      from json_to_recordset('${before}') as b (id uuid, sort_order integer) where c.id = b.id;`);
  await deleteAccounts();
  vi.unstubAllEnvs();
});

describe("quem não é administrador não muda nada", () => {
  let id: string;
  beforeAll(async () => {
    browseAs(admin);
    id = await create({ name: `Trancada ${mark}` });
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
      await createCategory(form()),
      await updateCategory(id, form({ name: "Invadida" })),
      await setCategoryVisible(id, false),
      await sortCategories([id]),
      await deleteCategory(id),
    ]) {
      expect(result).toEqual({ ok: false, error: SESSION_EXPIRED });
    }
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("administrador", () => {
  test("cria no fim da ordem, com o endereço do nome", async () => {
    const id = await create({ name: `Pão de Açúcar ${mark}`, sceneId: "mare" });

    expect((await readPanelCategories()).at(-1)).toEqual({
      id,
      slug: `pao-de-acucar-${mark}`,
      name: `Pão de Açúcar ${mark}`,
      description: `Frase ${mark}`,
      sceneId: "mare",
      isActive: true,
      productCount: 0,
      slideCount: 0,
    });
    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.catalog);
  });

  test("edita tudo menos o endereço", async () => {
    const id = await create({ name: `Antes ${mark}` });
    const changed = form({ name: `Depois ${mark}`, sceneId: "acai", isActive: false });
    updateTag.mockClear();

    const extra = { ...changed, slug: "outro-endereco", sort_order: -5 };
    expect(await updateCategory(id, extra)).toEqual({ ok: true, data: null });

    expect(await read(id)).toMatchObject({ ...changed, slug: `antes-${mark}` });
    expect((await readPanelCategories()).at(-1)!.id).toBe(id);
    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.catalog);
  });

  test("escondida, some para o visitante e continua no painel", async () => {
    const id = await create();
    const seen = async () =>
      (await visitorClient().from("categories").select("id").eq("id", id)).data;

    expect(await setCategoryVisible(id, false)).toEqual({ ok: true, data: null });
    expect(await seen()).toEqual([]);
    expect(await read(id)).toMatchObject({ isActive: false });

    expect(await setCategoryVisible(id, true)).toEqual({ ok: true, data: null });
    expect(await seen()).toEqual([{ id }]);
  });

  test("reordena", async () => {
    await create();
    const ids = (await readPanelCategories()).map(({ id }) => id).reverse();
    updateTag.mockClear();

    expect(await sortCategories(ids)).toEqual({ ok: true, data: null });

    expect((await readPanelCategories()).map(({ id }) => id)).toEqual(ids);
    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.catalog);
  });

  test("lista velha não reordena", async () => {
    const id = await create();
    const was = snapshot();
    updateTag.mockClear();

    expect(await sortCategories([id, randomUUID()])).toEqual({
      ok: false,
      error: "A lista mudou em outro aparelho. Recarregue a página.",
    });
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("a que não existe mais não é editada, e apagar de novo dá certo", async () => {
    const id = await create();
    expect(await deleteCategory(id)).toEqual({ ok: true, data: null });
    expect(await read(id)).toBeUndefined();
    updateTag.mockClear();

    const gone = {
      ok: false,
      error: "Esta categoria não existe mais. Recarregue a página.",
    };
    expect(await updateCategory(id, form())).toEqual(gone);
    expect(await setCategoryVisible(id, false)).toEqual(gone);
    expect(updateTag).not.toHaveBeenCalled();
    expect(await deleteCategory(id)).toEqual({ ok: true, data: null });
  });

  test("conta produtos e slides que só levam a ela; com produto não apaga", async () => {
    const id = await create();
    const other = await create();
    addProduct(id);
    const [only, both] = own.slides;
    sql(`insert into public.featured_slides (id, category_id, product_id, eyebrow, title, description, primary_label, scene, is_active)
      values ('${only}', '${id}', null, 'Prova', array['Prova'], 'Prova', 'Ver', 'brasa', false),
        ('${both}', '${id}', '${own.products.at(-1)}', 'Prova', array['Prova'], 'Prova', 'Ver', 'brasa', false);`);

    expect(await read(id)).toMatchObject({ productCount: 1, slideCount: 1 });
    expect(await read(other)).toMatchObject({ productCount: 0, slideCount: 0 });
    updateTag.mockClear();
    expect(await deleteCategory(id)).toEqual({
      ok: false,
      error: "Há 1 produto nesta categoria. Mude-o de categoria ou apague-o antes.",
    });

    addProduct(id);
    addProduct(id);
    expect(await deleteCategory(id)).toEqual({
      ok: false,
      error: "Há 3 produtos nesta categoria. Mude-os de categoria ou apague-os antes.",
    });
    expect(await read(id)).toMatchObject({ productCount: 3 });
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("dois nomes iguais, um depois do outro e ao mesmo tempo", async () => {
    const name = `Gêmeas ${mark}`;
    await create({ name });
    await create({ name });
    await Promise.all([create({ name }), create({ name }), create({ name })]);

    const slugs = (await readPanelCategories())
      .filter((category) => category.name === name)
      .map(({ slug }) => slug);
    expect(slugs.sort()).toEqual(
      ["", "-2", "-3", "-4", "-5"].map((end) => `gemeas-${mark}${end}`),
    );
  });

  test("nome só de emoji funciona", async () => {
    const id = await create({ name: "🍔🍟" });

    expect(await read(id)).toMatchObject({
      name: "🍔🍟",
      slug: expect.stringMatching(/^categoria(-\d+)?$/),
    });
  });

  test("o nome que o cardápio usa ganha número", async () => {
    const id = await create({ name: "Promoções" });

    expect((await read(id))!.slug).toMatch(/^promocoes-\d+$/);
  });

  test("entrada torta é recusada sem mudar nada", async () => {
    const id = await create();
    const was = snapshot();
    updateTag.mockClear();
    const bad = "não é uuid";
    const wrong = <T,>(value: unknown) => value as T;

    for (const input of [null, [], "texto", {}]) {
      expect(await createCategory(wrong(input))).toMatchObject({ ok: false });
      expect(await updateCategory(id, wrong(input))).toMatchObject({ ok: false });
    }
    expect(await createCategory(wrong({ ...form(), sceneId: "neve" }))).toEqual({
      ok: false,
      error: "Escolha o visual",
      field: "sceneId",
    });
    for (const result of [
      await updateCategory(bad, form()),
      await updateCategory(wrong(null), form()),
      await setCategoryVisible(bad, false),
      await setCategoryVisible(id, wrong("false")),
      await sortCategories(wrong(null)),
      await sortCategories([id, bad]),
      await deleteCategory(bad),
      await deleteCategory(wrong([id])),
    ]) {
      expect(result).toEqual({ ok: false, error: INVALID_INPUT });
    }
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
