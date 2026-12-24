// O envio de ponta a ponta contra o banco local: a ação assina, o aparelho envia e o servidor
// confere. De falso, só o que o Next e o navegador dariam: os cookies e o XMLHttpRequest.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { signPhoto } from "@/app/admin/(painel)/photo-actions";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { NOT_A_PHOTO, NotAPhotoError } from "@/lib/photos/photo-rules";
import { PHOTO_TOO_BIG, sendPhotoTo } from "@/lib/photos/send-photo";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_MISSING } from "@/lib/validations/photo";
import { photoUrl } from "@/services/db/shared-rows";
import { confirmPhoto, removeOldPhoto } from "@/services/photos";
import type { PhotoFolder } from "@/types/panel";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  serviceClient,
  sql,
  userId,
} from "./local-supabase";

/** Os cookies do navegador da vez. */
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) =>
      value ? jar.set(name, value) : jar.delete(name),
  }),
}));
vi.mock("next/server", () => ({ connection: async () => {} }));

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
    // Sem chave nenhuma, como o navegador: só o endereço assinado.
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

/** Passa a sessão da conta para os cookies, como o navegador dela os teria. */
async function cookiesOf(client: Account): Promise<Cookies> {
  const { data } = await client.auth.getSession();
  jar.clear();
  const { supabase } = await createClient(env());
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

const env = () => ({ url: local.url, publishableKey: local.publishableKey });
const bucket = () => serviceClient().storage.from("cardapio");
const sent: string[] = [];
const own = {
  category: randomUUID(),
  product: randomUUID(),
  group: randomUUID(),
  option: randomUUID(),
  slide: randomUUID(),
};
let admin: Cookies;

/** Só o começo importa: é por ele que a foto é reconhecida. */
const WEBP = Buffer.from("RIFF\0\0\0\0WEBPVP8 teste", "latin1");
const PNG = Buffer.from("\x89PNG\r\n\x1a\nteste", "latin1");
const JPEG = Buffer.from("\xff\xd8\xff\xe0teste", "latin1");

async function send(folder: PhotoFolder, bytes: Buffer = WEBP, type = "image/webp", part = type) {
  const blob = new Blob([new Uint8Array(bytes)], { type: part });
  const photo = await sendPhotoTo(folder)(
    { blob, width: 10, height: 20, type },
    { signal: new AbortController().signal, onProgress: () => {} },
  );
  sent.push(photo.path);
  return photo;
}

async function session() {
  return (await createClient(env())).supabase;
}

const exists = async (path: string) =>
  (await fetch(photoUrl(local.url, path), { cache: "no-store" })).status === 200;

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  vi.stubEnv("SUPABASE_SECRET_KEY", local.secretKey);
  vi.stubGlobal("XMLHttpRequest", FetchRequest);
  admin = await cookiesOf(await createAccount("admin"));
});

afterAll(async () => {
  sql(`delete from public.featured_slides where id = '${own.slide}';
    delete from public.product_option_groups where id = '${own.group}';
    delete from public.products where id = '${own.product}';
    delete from public.categories where id = '${own.category}';`);
  if (sent.length) {
    const { error } = await bucket().remove(sent);
    if (error) throw error;
  }
  await deleteAccounts();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("quem não é administrador não recebe endereço", () => {
  test.each([
    ["visitante", async (): Promise<Cookies> => []],
    ["conta comum", async () => cookiesOf(await createAccount())],
    [
      "ex-administrador",
      async () => {
        const client = await createAccount("admin");
        const cookies = await cookiesOf(client);
        expect(await userId(client)).toBeTruthy();
        await removeRole(client);
        return cookies;
      },
    ],
  ])("%s", async (_, signIn) => {
    browseAs(await signIn());

    expect(await signPhoto("produtos", "image/webp")).toEqual({
      ok: false,
      error: SESSION_EXPIRED,
    });
  });
});

describe("administrador", () => {
  beforeAll(() => browseAs(admin));

  test.each([
    ["webp", "image/webp", WEBP],
    ["jpg", "image/jpeg", JPEG],
    ["png", "image/png", PNG],
  ])("envia %s, e o servidor aceita", async (extension, type, bytes) => {
    const photo = await send("produtos", bytes, type);

    expect(photo.path).toMatch(new RegExp(`^produtos/[0-9a-f-]{36}\\.${extension}$`));
    expect(await confirmPhoto(await session(), "produtos", photo, null)).toBeNull();
    const found = await fetch(photo.src);
    expect(found.headers.get("content-type")).toBe(type);
    expect(found.headers.get("cache-control")).toBe("max-age=31536000");
    expect(Buffer.from(await found.arrayBuffer()).equals(bytes)).toBe(true);
  });

  test.each([
    ["texto disfarçado de webp", Buffer.from("isto é texto")],
    ["PNG com nome de webp", PNG],
  ])("%s é recusado", async (_, bytes) => {
    const photo = await send("produtos", bytes);

    expect(await confirmPhoto(await session(), "produtos", photo, null)).toBe(NOT_A_PHOTO);
  });

  test("caminho que não serve é recusado", async () => {
    const real = await send("banner");
    const supabase = await session();

    for (const path of [
      `produtos/${randomUUID()}.webp`,
      real.path,
      `produtos/../${real.path}`,
      "produtos/inventado.webp",
    ]) {
      const photo = { path, width: 1, height: 1 };
      expect(await confirmPhoto(supabase, "produtos", photo, null), path).toBe(PHOTO_MISSING);
    }
    expect(await confirmPhoto(supabase, "banner", real, null)).toBeNull();
  });

  test("o que o Storage recusa chega com o motivo", async () => {
    // Assina webp e manda SVG: o tipo que vale é o da parte enviada.
    await expect(send("produtos", Buffer.from("<svg/>"), "image/webp", "image/svg+xml")).rejects
      .toThrow(NotAPhotoError);

    const big = Buffer.alloc(10 * 1024 * 1024 + 1);
    await expect(send("produtos", big)).rejects.toThrow(PHOTO_TOO_BIG);
  });

  test("a foto trocada é apagada", async () => {
    const old = await send("produtos");
    const next = await send("produtos");
    const supabase = await session();

    await removeOldPhoto(supabase, old.path, old.path);
    expect(await exists(old.path)).toBe(true);
    await removeOldPhoto(supabase, old.path, next.path);

    expect(await exists(old.path)).toBe(false);
    expect(await exists(next.path)).toBe(true);
  });

  test("a que outro cadastro usa fica", async () => {
    const paths: Record<string, string> = {};
    for (const [place, folder] of [
      ["produto", "produtos"],
      ["opção", "opcoes"],
      ["banner", "banner"],
      ["logotipo", "marca"],
      ["ingrediente", "banner"],
      ["partícula", "banner"],
    ] as const) {
      paths[place] = (await send(folder)).path;
    }
    const list = (path: string) =>
      `'${JSON.stringify([{ path, width: 1, height: 1 }])}'`;
    sql(`begin;
      insert into public.categories (id, slug, name, description, scene)
        values ('${own.category}', 'foto-${own.category}', 'Categoria de prova', 'Prova', 'brasa');
      insert into public.products (id, category_id, slug, name, description, price_cents,
          image_path, image_width, image_height, is_active)
        values ('${own.product}', '${own.category}', 'foto-${own.product}', 'Prato de prova', 'Prova',
          100, '${paths.produto}', 1, 1, false);
      insert into public.product_option_groups (id, name, kind, min_select, max_select)
        values ('${own.group}', 'Grupo de prova', 'extra', 0, 1);
      insert into public.product_options (id, group_id, name, price_cents, image_path, image_width, image_height)
        values ('${own.option}', '${own.group}', 'Opção de prova', 0, '${paths["opção"]}', 1, 1);
      insert into public.featured_slides (id, product_id, eyebrow, title, description, primary_label, scene,
          image_path, image_width, image_height, ingredients, particles, is_active)
        values ('${own.slide}', '${own.product}', 'Prova', array['Prova'], 'Prova', 'Ver', 'brasa', '${paths["banner"]}', 1, 1,
          ${list(paths["ingrediente"])}, ${list(paths["partícula"])}, false);
      commit;`);
    const settings = sql(`select format('%L, %L, %L', logo_path, logo_width, logo_height)
      from public.restaurant_settings;`);
    const supabase = await session();

    try {
      sql(`update public.restaurant_settings
        set (logo_path, logo_width, logo_height) = ('${paths["logotipo"]}', 1, 1);`);
      for (const [place, path] of Object.entries(paths)) {
        await removeOldPhoto(supabase, path, null);
        expect(await exists(path), place).toBe(true);
      }
    } finally {
      sql(`update public.restaurant_settings
        set (logo_path, logo_width, logo_height) = (${settings});`);
    }
  });

  test("a da demonstração fica", async () => {
    const supabase = await session();
    const { data } = await bucket().list("products");
    const path = `products/${data![0].name}`;

    await removeOldPhoto(supabase, path, null);

    expect(await exists(path)).toBe(true);
    expect(await confirmPhoto(supabase, "produtos", { path, width: 1, height: 1 }, path)).toBeNull();
  });

  test("falha ao apagar não lança, e a foto fica", async () => {
    const photo = await send("produtos");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const supabase = await session();
    vi.spyOn(supabase, "storage", "get").mockImplementation(() => {
      throw new Error("fora do ar");
    });

    await expect(removeOldPhoto(supabase, photo.path, null)).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledOnce();
    expect(await exists(photo.path)).toBe(true);
    vi.restoreAllMocks();
  });
});
