// O banner contra o banco local: a leitura e as ações do painel, e o que o
// visitante recebe da loja nos mesmos casos. Os slides de demonstração não mudam.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import {
  createSlide,
  deleteSlide,
  updateSlide,
  setSlideVisible,
  sortSlides,
} from "@/app/admin/(painel)/promocoes/slide-actions";
import { cacheTags } from "@/config/cache-tags";
import { slideStatus } from "@/lib/panel/slides";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { NOT_A_PHOTO } from "@/lib/photos/photo-rules";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_MISSING } from "@/lib/validations/photo";
import { SLIDE_PHOTO_NEEDED, type SlideForm } from "@/lib/validations/slide";
import { readShowcase } from "@/services/db/showcase";
import { photoUrl } from "@/services/db/shared-rows";
import { readPanelProducts } from "@/services/panel-products";
import { readPanelSlides } from "@/services/panel-slides";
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
vi.mock("next/cache", () => ({ updateTag, cacheTag: () => {}, cacheLife: () => {} }));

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
  await vi.waitFor(() => expect(jar.size).toBeGreaterThan(0));
  return [...jar];
}

function browseAs(cookies: Cookies) {
  jar.clear();
  for (const [name, value] of cookies) jar.set(name, value);
}

/** Vai na descrição de tudo o que o teste cria: é por ela que se limpa. */
const mark = `prova-${randomUUID().slice(0, 8)}`;
const own = { category: randomUUID(), product: randomUUID() };
const sent: string[] = [];
let admin: Cookies;
let originalOrder: string[] = [];

async function send(bytes = "RIFF\0\0\0\0WEBPVP8 teste") {
  const blob = new Blob([new Uint8Array(Buffer.from(bytes, "latin1"))], { type: "image/webp" });
  const photo = await sendPhotoTo("banner")(
    { blob, width: 10, height: 20, type: "image/webp" },
    { signal: new AbortController().signal, onProgress: () => {} },
  );
  sent.push(photo.path);
  return photo.path;
}

const upload = async (bytes?: string) => ({ path: await send(bytes), width: 10, height: 20, src: "x" });
const piece = (photo: { path: string; width: number; height: number; src: string }) => ({
  ...photo,
  scale: null,
  rotation: null,
});

const form = (changes: Partial<SlideForm> = {}): SlideForm => ({
  target: "product",
  productId: own.product,
  categoryId: "",
  eyebrow: "Prova",
  line1: "Prova",
  line2: "",
  description: `Frase ${mark}`,
  sceneId: "brasa",
  photo: null,
  primaryLabel: "Pedir",
  secondaryLabel: "",
  ingredients: [],
  isActive: true,
  ...changes,
});

async function create(changes: Partial<SlideForm> = {}) {
  const result = await createSlide(form(changes));
  if (!result.ok) throw new Error(result.error);
  return result.data.id;
}

const read = async (id: string) =>
  (await readPanelSlides()).find((slide) => slide.id === id)!;

const exists = async (path: string) =>
  (await fetch(photoUrl(local.url, path), { cache: "no-store" })).status === 200;

/** Um slide do teste: com produto e categoria, a não ser que se diga outra coisa. */
function addSlide({
  product = own.product as string | null,
  secondary = "Ver a categoria" as string | null,
  image = "banner/prova.webp" as string | null,
  pieces = [] as string[],
} = {}) {
  const id = randomUUID();
  const list = JSON.stringify(pieces.map((path) => ({ path, width: 1, height: 1 })));
  const value = (text: string | null) => (text === null ? "null" : `'${text}'`);
  sql(`insert into public.featured_slides (id, scene, eyebrow, title, description, image_path, image_width, image_height,
      sort_order, product_id, category_id, primary_label, secondary_label, ingredients, particles)
    values ('${id}', 'brasa', 'Prova', array['Prova'], 'Frase ${mark}', ${value(image)},
      ${image ? "1, 1" : "null, null"}, 1000, ${value(product)}, '${own.category}', 'Pedir', ${value(secondary)},
      '${list}', '${list}');`);
  return id;
}

async function status(id: string) {
  const [slides, data] = await Promise.all([readPanelSlides(), readPanelProducts()]);
  const slide = slides.find((found) => found.id === id)!;
  return slideStatus(slide, { ...data, now: new Date() });
}

/** O que a loja entrega ao visitante. */
const inStore = async (id: string) =>
  (await readShowcase({ url: local.url, publishableKey: local.publishableKey })).find((slide) => slide.id === id);

const snapshot = () =>
  sql(`select json_agg(s order by s.id) from public.featured_slides as s;`);

const order = async () => (await readPanelSlides()).map(({ id }) => id);

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  vi.stubEnv("SUPABASE_SECRET_KEY", local.secretKey);
  vi.stubGlobal("XMLHttpRequest", FetchRequest);
  sql(`insert into public.categories (id, slug, name, description, scene)
      values ('${own.category}', 'cat-${own.category}', 'Categoria ${mark}', 'Frase ${mark}', 'brasa');
    insert into public.products (id, category_id, slug, name, description, price_cents)
      values ('${own.product}', '${own.category}', 'item-${own.product}', 'Item ${mark}', 'Frase ${mark}', 2000);`);
  admin = await cookiesOf(await createAccount("admin"));
  browseAs(admin);
  originalOrder = await order();
});

beforeEach(() => {
  browseAs(admin);
  updateTag.mockClear();
});

const clean = () =>
  sql(`delete from public.featured_slides where description = 'Frase ${mark}';`);

afterAll(async () => {
  clean();
  // A ordem de antes, caso um teste pare no meio.
  originalOrder.forEach((id, position) =>
    sql(`update public.featured_slides set sort_order = ${position} where id = '${id}' and sort_order <> ${position};`),
  );
  sql(`delete from public.products where id = '${own.product}';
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
    browseAs(admin);
    const id = addSlide();
    const ids = await order();
    const was = snapshot();
    browseAs(cookies);
    updateTag.mockClear();

    for (const result of [
      await createSlide(form({ photo: null })),
      await updateSlide(id, form({ eyebrow: "Invadido" })),
      await setSlideVisible(id, false),
      await sortSlides(ids.toReversed()),
      await deleteSlide(id),
    ]) {
      expect(result).toEqual({ ok: false, error: SESSION_EXPIRED });
    }
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
    clean();
  });
});

describe("administrador", () => {
  test("o painel e a loja concordam com o produto e a categoria escondidos", async () => {
    const other = randomUUID();
    sql(`insert into public.products (id, category_id, slug, name, description, price_cents)
      values ('${other}', '${own.category}', 'item-${other}', 'Item ${mark}', 'Frase ${mark}', 2000);`);
    const id = addSlide();
    const only = addSlide({ product: null, secondary: null });
    const href = async () => (await inStore(id))?.primary.href;
    const expectNowhere = async () => {
      for (const slide of [id, only]) {
        expect((await status(slide)).state).toBe("no-destination");
        expect(await inStore(slide)).toBeUndefined();
      }
    };

    expect((await status(id)).state).toBe("shown");
    expect(await href()).toBe(`/produto/item-${own.product}`);

    sql(`update public.products set is_active = false where id = '${own.product}';`);
    expect((await status(id)).state).toBe("to-category");
    expect(await href()).toBe(`/cardapio?categoria=cat-${own.category}`);

    // Sem outro produto à vista, a categoria também sai da loja.
    sql(`update public.products set is_active = false where id = '${other}';`);
    await expectNowhere();

    sql(`update public.products set is_active = true where id = '${other}';
      update public.categories set is_active = false where id = '${own.category}';`);
    await expectNowhere();

    sql(`delete from public.products where id = '${other}';`);
    sql(`update public.categories set is_active = true where id = '${own.category}';
      update public.products set is_active = true where id = '${own.product}';`);
    clean();
  });

  test("produto apagado leva à categoria, e sem foto não aparece", async () => {
    const gone = randomUUID();
    sql(`insert into public.products (id, category_id, slug, name, description, price_cents)
      values ('${gone}', '${own.category}', 'item-${gone}', 'Item ${mark}', 'Frase ${mark}', 2000);`);
    const id = addSlide({ product: gone });
    const bare = addSlide({ image: null });
    sql(`delete from public.products where id = '${gone}';`);

    expect((await status(id)).state).toBe("to-category");
    expect((await inStore(id))?.primary.href).toBe(`/cardapio?categoria=cat-${own.category}`);
    expect((await status(bare)).state).toBe("no-photo");
    expect(await inStore(bare)).toBeUndefined();
    clean();
  });

  test("desliga da loja", async () => {
    const id = addSlide();

    expect(await setSlideVisible(id, false)).toEqual({ ok: true, data: null });
    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.showcase);
    expect(await inStore(id)).toBeUndefined();
    expect((await readPanelSlides()).find((slide) => slide.id === id)?.isActive).toBe(false);
    expect(await setSlideVisible(randomUUID(), false)).toMatchObject({ ok: false });
    clean();
  });

  test("ordena e devolve a ordem de antes; lista velha não ordena", async () => {
    const id = addSlide();
    const was = await order();

    expect(await sortSlides(was.toReversed())).toEqual({ ok: true, data: null });
    expect(await order()).toEqual(was.toReversed());
    expect(await sortSlides(was)).toEqual({ ok: true, data: null });
    expect(await order()).toEqual(was);

    const rows = snapshot();
    expect(await sortSlides([id, randomUUID()])).toMatchObject({ ok: false });
    expect(snapshot()).toBe(rows);
    clean();
  });

  test("apagar leva as fotos que só ele usava", async () => {
    const [main, piece, shared] = [await send(), await send(), await send()];
    const id = addSlide({ image: main, pieces: [piece, shared] });
    addSlide({ image: shared });

    expect(await deleteSlide(id)).toEqual({ ok: true, data: null });

    expect((await readPanelSlides()).some((slide) => slide.id === id)).toBe(false);
    expect(await exists(main)).toBe(false);
    expect(await exists(piece)).toBe(false);
    expect(await exists(shared)).toBe(true);
    expect(await deleteSlide(id)).toEqual({ ok: true, data: null });
    clean();
  });

  test("cria no fim, e a categoria sozinha vai sem produto nem segundo texto", async () => {
    // O produto do teste não tem foto: sem a do slide, é recusado.
    expect(await createSlide(form())).toEqual({ ok: false, error: SLIDE_PHOTO_NEEDED, field: "photo" });
    const photo = await upload();
    const first = await create({ photo });
    updateTag.mockClear();
    const second = await create({
      target: "category",
      categoryId: own.category.toUpperCase(),
      secondaryLabel: "Sobra da tela",
      line2: "segunda",
      photo,
    });

    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.showcase);
    expect((await order()).slice(-2)).toEqual([first, second]);
    expect(await read(second)).toMatchObject({
      productId: null,
      secondaryLabel: null,
      categoryId: own.category,
      title: ["Prova", "segunda"],
      particles: [],
    });
    expect((await inStore(second))?.primary.href).toBe(`/cardapio?categoria=cat-${own.category}`);
    clean();
  });

  test("edita pelo id em maiúsculas; troca de foto e de ingrediente apaga os antigos", async () => {
    const [main, drop, shared] = [await upload(), await upload(), await upload()];
    const id = await create({ photo: main, ingredients: [piece(drop), piece(shared)] });
    addSlide({ image: shared.path });
    const [next, added] = [await upload(), await upload()];

    // Recusado: nada é apagado.
    const invented = piece({ ...added, path: "banner/00000000-0000-4000-8000-000000000000.webp" });
    const demo = piece({ ...added, path: "ingredients/inventado.webp" });
    for (const wrong of [invented, demo]) {
      expect(await updateSlide(id, form({ photo: next, ingredients: [wrong] }))).toEqual({
        ok: false,
        error: PHOTO_MISSING,
        field: "ingredients",
      });
    }
    const fake = piece(await upload("<html><script>alert(1)</script></html>"));
    expect(await updateSlide(id, form({ photo: next, ingredients: [fake] }))).toMatchObject({ error: NOT_A_PHOTO });
    expect(await updateSlide(id, form({ photo: next, categoryId: randomUUID(), secondaryLabel: "Ver" }))).toMatchObject({ field: "categoryId" });
    expect(await updateSlide(id, form({ photo: next, productId: randomUUID() }))).toMatchObject({ field: "productId" });
    expect(await exists(main.path)).toBe(true);
    expect(await exists(drop.path)).toBe(true);

    const changed = form({
      productId: own.product.toUpperCase(),
      photo: next,
      ingredients: [piece({ ...added, width: 10 })],
    });
    expect(await updateSlide(id.toUpperCase(), changed)).toEqual({ ok: true, data: null });

    expect((await read(id)).ingredients.map(({ photo }) => photo.path)).toEqual([added.path]);
    expect(await exists(main.path)).toBe(false);
    expect(await exists(drop.path)).toBe(false);
    expect(await exists(shared.path)).toBe(true);
    clean();
  });

  test("a foto de demonstração passa com as medidas e os ajustes do banco", async () => {
    const demo = (await readPanelSlides()).flatMap(({ ingredients }) => ingredients).find(({ scale }) => scale !== null)!;
    const id = await create({
      photo: await upload(),
      ingredients: [{ ...demo.photo, width: 999, scale: demo.scale, rotation: demo.rotation }],
    });

    expect((await read(id)).ingredients[0]).toMatchObject({ photo: { width: demo.photo.width }, scale: demo.scale });
    clean();
  });

  test("slide que sumiu e produto apagado", async () => {
    const gone = randomUUID();
    sql(`insert into public.products (id, category_id, slug, name, description, price_cents)
      values ('${gone}', '${own.category}', 'item-${gone}', 'Item ${mark}', 'Frase ${mark}', 2000);`);
    const photo = await upload();
    const id = await create({ productId: gone, photo, categoryId: own.category, secondaryLabel: "Ver" });
    sql(`delete from public.products where id = '${gone}';`);

    expect((await read(id)).productId).toBeNull();
    expect((await inStore(id))?.primary).toMatchObject({ label: "Ver" });
    expect(await updateSlide(id, form({ productId: gone, photo }))).toMatchObject({ field: "productId" });
    expect(await updateSlide(randomUUID(), form({ photo }))).toEqual({
      ok: false,
      error: "Este slide não existe mais. Recarregue a página.",
    });
    clean();
  });
});
