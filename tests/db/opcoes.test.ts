// Os grupos de opções contra o banco local: as ações como o navegador as chama.
// De falso, só o que o Next e o navegador dariam: os cookies, o updateTag e o
// XMLHttpRequest.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createProduct } from "@/app/admin/(painel)/produtos/actions";
import {
  deleteOptionGroup,
  saveOptionGroup,
} from "@/app/admin/(painel)/produtos/option-group-actions";
import { cacheTags } from "@/config/cache-tags";
import { optionGroupFormOf } from "@/lib/panel/option-groups";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { NOT_A_PHOTO } from "@/lib/photos/photo-rules";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { createClient } from "@/lib/supabase/server";
import type { OptionGroupForm } from "@/lib/validations/option-group";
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
type Option = OptionGroupForm["options"][number];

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

/** Vai no nome dos grupos e na descrição dos produtos: é por ela que se limpa. */
const mark = `prova-${randomUUID().slice(0, 8)}`;
const category = randomUUID();
const sent: string[] = [];
let admin: Cookies;

const option = (name: string, changes: Partial<Option> = {}): Option => ({
  id: null,
  name,
  priceCents: 0,
  maxQuantity: 1,
  isAvailable: true,
  photo: null,
  ...changes,
});

const form = (changes: Partial<OptionGroupForm> = {}): OptionGroupForm => ({
  name: `Grupo ${mark}`,
  kind: "extra",
  minSelect: 0,
  maxSelect: 2,
  options: [option("Bacon", { priceCents: 300 }), option("Queijo")],
  ...changes,
});

async function create(changes: Partial<OptionGroupForm> = {}) {
  const result = await saveOptionGroup(null, form(changes));
  if (!result.ok) throw new Error(result.error);
  return result.data.id;
}

async function read(id: string) {
  return (await readPanelProducts()).optionGroups.find((group) => group.id === id)!;
}

async function addProduct(name: string, groupIds: string[]) {
  const result = await createProduct({
    name,
    description: `Frase ${mark}`,
    categoryId: category,
    photo: null,
    priceCents: 1000,
    promoPriceCents: null,
    promoStartsAt: "",
    promoEndsAt: "",
    badge: "",
    sceneId: null,
    isActive: false,
    isAvailable: true,
    isFeatured: false,
    isBestSeller: false,
    groupIds,
  });
  if (!result.ok) throw new Error(result.error);
  return result.data.id;
}

/** Só as linhas do teste: o banco é dividido. */
const snapshot = () =>
  sql(`select json_build_array(
      (select json_agg(g order by g.id) from public.product_option_groups as g where g.name like '%${mark}%'),
      (select json_agg(o order by o.id) from public.product_options as o
        join public.product_option_groups as g on g.id = o.group_id where g.name like '%${mark}%'));`);

async function send(bytes = "RIFF\0\0\0\0WEBPVP8 teste") {
  const blob = new Blob([new Uint8Array(Buffer.from(bytes, "latin1"))], { type: "image/webp" });
  const photo = await sendPhotoTo("opcoes")(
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
  sql(`insert into public.categories (id, slug, name, description, scene, is_active)
    values ('${category}', 'cat-${category}', 'Categoria ${mark}', 'Frase ${mark}', 'brasa', false);`);
  admin = await cookiesOf(await createAccount("admin"));
});

beforeEach(() => {
  browseAs(admin);
  updateTag.mockClear();
});

afterAll(async () => {
  sql(`delete from public.products where description like '%${mark}%';
    delete from public.product_option_groups where name like '%${mark}%';
    delete from public.categories where id = '${category}';`);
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
      await saveOptionGroup(null, form()),
      await saveOptionGroup(id, form({ name: `Invadido ${mark}` })),
      await deleteOptionGroup(id),
    ]) {
      expect(result).toEqual({ ok: false, error: SESSION_EXPIRED });
    }
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("administrador", () => {
  test("cria, liga a dois produtos e edita mantendo ids e ligações", async () => {
    const id = await create({ name: `Extras ${mark}` });
    expect(updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.catalog);
    const first = await addProduct(`Primeiro ${mark}`, [id]);
    const second = await addProduct(`Segundo ${mark}`, [id]);
    const before = await read(id);
    expect(before.products).toEqual([
      { id: first, name: `Primeiro ${mark}` },
      { id: second, name: `Segundo ${mark}` },
    ]);
    const [bacon, cheese] = before.options;

    const changed = optionGroupFormOf(before);
    changed.options = [{ ...cheese, priceCents: 150 }, option("Ovo")];
    expect(await saveOptionGroup(id, changed)).toEqual({ ok: true, data: { id } });

    const after = await read(id);
    expect(after.options.map(({ name }) => name)).toEqual(["Queijo", "Ovo"]);
    expect(after.options[0]).toMatchObject({ id: cheese.id, priceCents: 150 });
    expect(after.options.map((item) => item.id)).not.toContain(bacon.id);
    expect(after.products).toEqual(before.products);
  });

  test("grupo em uso não apaga e diz os nomes; solto apaga, e de novo dá certo", async () => {
    const id = await create();
    await addProduct(`Alfa ${mark}`, [id]);
    await addProduct(`Beta ${mark}`, [id]);
    updateTag.mockClear();

    expect(await deleteOptionGroup(id)).toEqual({
      ok: false,
      error: `Este grupo é usado por Alfa ${mark} e Beta ${mark}. Tire-o desses produtos antes.`,
    });
    expect(updateTag).not.toHaveBeenCalled();
    expect(await read(id)).toBeDefined();

    sql(`delete from public.product_option_group_links where group_id = '${id}';`);
    expect(await deleteOptionGroup(id)).toEqual({ ok: true, data: null });
    expect(await read(id)).toBeUndefined();
    expect(await deleteOptionGroup(id)).toEqual({ ok: true, data: null });
  });

  test("a retirada ganha “Sem”, e o nome que não mudou fica", async () => {
    const id = await create({ kind: "removal", options: [option("cebola"), option("Gelo")] });
    expect(await read(id)).toMatchObject({
      minSelect: 0,
      maxSelect: 2,
      options: [{ name: "Sem cebola" }, { name: "Sem Gelo" }],
    });
    sql(`update public.product_options set name = 'Menos doce' where group_id = '${id}' and name = 'Sem Gelo';`);

    const changed = optionGroupFormOf(await read(id));
    changed.options.push(option("sem picles"));
    expect(await saveOptionGroup(id, changed)).toMatchObject({ ok: true });

    expect((await read(id)).options.map(({ name }) => name)).toEqual([
      "Sem cebola",
      "Menos doce",
      "Sem picles",
    ]);
    const long = form({ kind: "removal", options: [option("a".repeat(37))] });
    expect(await saveOptionGroup(null, long)).toMatchObject({ ok: false, field: "options" });
  });

  test("tamanho sem opção de preço zero é recusado", async () => {
    const was = snapshot();
    const sizes = form({ kind: "size", options: [option("P", { priceCents: 100 })] });

    expect(await saveOptionGroup(null, sizes)).toEqual({
      ok: false,
      error: "Deixe o menor tamanho em R$ 0,00: ele é o preço do produto",
      field: "options",
    });
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("tipo que muda, opção de outro grupo e entrada torta são recusados", async () => {
    const id = await create();
    const other = await create();
    const [mine] = (await read(id)).options;
    const [theirs] = (await read(other)).options;
    const was = snapshot();
    updateTag.mockClear();
    const stale = {
      ok: false,
      error: "Este grupo mudou em outro aparelho. Recarregue a página.",
    };

    expect(await saveOptionGroup(id, form({ kind: "removal" }))).toMatchObject({
      ok: false,
      field: "kind",
    });
    expect(await saveOptionGroup(id, form({ options: [theirs] }))).toEqual(stale);
    expect(await saveOptionGroup(null, form({ options: [theirs] }))).toEqual(stale);
    expect(await saveOptionGroup(randomUUID(), form())).toEqual(stale);
    expect(await saveOptionGroup(id, form({ options: [mine, { ...mine, name: "Outra" }] }))).toMatchObject({
      ok: false,
      field: "options",
    });
    expect(await saveOptionGroup("não é uuid", form())).toEqual({ ok: false, error: INVALID_INPUT });
    expect(await deleteOptionGroup("não é uuid")).toEqual({ ok: false, error: INVALID_INPUT });
    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("foto trocada ou de opção que sai é apagada", async () => {
    const [old, gone, next] = [await send(), await send(), await send()];
    const id = await create({
      options: [option("A", { photo: old }), option("B", { photo: gone })],
    });
    const changed = optionGroupFormOf(await read(id));
    changed.options = [{ ...changed.options[0], photo: next }];

    expect(await saveOptionGroup(id, changed)).toMatchObject({ ok: true });

    expect(await exists(old.path)).toBe(false);
    expect(await exists(gone.path)).toBe(false);
    expect(await exists(next.path)).toBe(true);

    expect(await deleteOptionGroup(id)).toEqual({ ok: true, data: null });
    expect(await exists(next.path)).toBe(false);
  });

  test("arquivo falso é recusado, e nada é gravado", async () => {
    const id = await create();
    const fake = await send("<html><script>alert(1)</script></html>");
    const was = snapshot();
    updateTag.mockClear();
    const changed = form({ options: [option("Molho", { photo: fake })] });
    const refused = { ok: false, error: `Molho: ${NOT_A_PHOTO}`, field: "options" };

    expect(await saveOptionGroup(null, changed)).toEqual(refused);
    expect(await saveOptionGroup(id, changed)).toEqual(refused);

    expect(snapshot()).toBe(was);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
