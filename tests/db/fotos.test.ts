import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { photoUrl } from "@/services/db/shared-rows";
import { toDemoRows } from "@/services/demo/to-rows";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  serviceClient,
  visitorClient,
} from "./local-supabase";

/** Pasta só destes testes: as fotos de exemplo não são tocadas. */
const folder = `teste-${randomUUID()}`;
const photo = `${folder}/foto.webp`;

const { catalog, slides } = toDemoRows();
/** Toda foto citada nas linhas da demonstração. */
const demoPhotos = [
  ...new Set(
    [
      ...catalog.products.map((row) => row.image_path),
      ...catalog.options.map((row) => row.image_path),
      ...slides.flatMap((row) => [
        row.image_path,
        ...[row.ingredients, row.particles].flatMap((list) =>
          (list as { path: string }[]).map(({ path }) => path),
        ),
      ]),
    ].filter((path) => path !== null),
  ),
];

const readPhoto = (path: string) => readFile(`public/images/${path}`);
const webp = { contentType: "image/webp" };
const bucket = (client = serviceClient()) => client.storage.from("cardapio");

/** Abre pelo endereço, como o navegador: sem chave nenhuma. */
async function open(path: string) {
  const response = await fetch(photoUrl(local.url, path));
  return {
    status: response.status,
    type: response.headers.get("content-type"),
    bytes: Buffer.from(await response.arrayBuffer()),
  };
}

async function formerAdmin() {
  const client = await createAccount("admin");
  const listed = await bucket(client).list("products");
  expect(listed.data?.length).toBeGreaterThan(0);
  await removeRole(client);
  return client;
}

let original: Buffer;
let other: Buffer;

beforeAll(async () => {
  [original, other] = await Promise.all(
    ["particles/semente.webp", "particles/farelo.webp"].map(readPhoto),
  );
});

afterAll(async () => {
  const { data } = await bucket().list(folder);
  if (data?.length) {
    await bucket().remove(data.map(({ name }) => `${folder}/${name}`));
  }
  await deleteAccounts();
});

describe.each([
  ["visitante", async () => visitorClient()],
  ["conta comum", () => createAccount()],
  ["ex-administrador", formerAdmin],
])("%s", (_, signIn) => {
  let client: ReturnType<typeof visitorClient>;

  beforeAll(async () => {
    client = await signIn();
    const { error } = await bucket().upload(photo, original, {
      ...webp,
      upsert: true,
    });
    if (error) throw error;
  });

  test("abre pelo endereço toda foto da demonstração", async () => {
    expect(demoPhotos.length).toBeGreaterThan(0);
    for (const path of demoPhotos) {
      const found = await open(path);
      expect(found, path).toMatchObject({ status: 200, type: "image/webp" });
      expect(found.bytes.equals(await readPhoto(path)), path).toBe(true);
    }
  });

  test("não lista nada", async () => {
    for (const path of ["", "products", folder]) {
      const { data, error } = await bucket(client).list(path);
      expect(error, path).toBeNull();
      expect(data, path).toEqual([]);
    }
  });

  test("não envia, não troca e não apaga", async () => {
    const added = `${folder}/nova.webp`;
    const sent = await bucket(client).upload(added, other, webp);
    expect(sent.error).not.toBeNull();
    expect((await open(added)).status).not.toBe(200);

    const updated = await bucket(client).update(photo, other, webp);
    expect(updated.error).not.toBeNull();
    const upserted = await bucket(client).upload(photo, other, {
      ...webp,
      upsert: true,
    });
    expect(upserted.error).not.toBeNull();

    // Sem direito, apagar não dá erro: só não alcança nada.
    const removed = await bucket(client).remove([photo]);
    expect(removed).toMatchObject({ data: [], error: null });

    expect((await open(photo)).bytes.equals(original)).toBe(true);
  });
});

describe("administrador", () => {
  let admin: ReturnType<typeof visitorClient>;

  /** Rotas que o supabase-js não oferece com estas opções. */
  async function callStorage(route: string, init: RequestInit) {
    const { data } = await admin.auth.getSession();
    return fetch(`${local.url}/storage/v1/${route}`, {
      method: "POST",
      ...init,
      headers: {
        apikey: local.publishableKey,
        authorization: `Bearer ${data.session?.access_token}`,
        ...init.headers,
      },
    });
  }

  beforeAll(async () => {
    admin = await createAccount("admin");
  });

  test("envia, lista, troca, abre e apaga", async () => {
    const path = `${folder}/do-admin.webp`;

    expect((await bucket(admin).upload(path, original, webp)).error).toBeNull();
    const listed = await bucket(admin).list(folder);
    expect(listed.data?.map(({ name }) => name)).toContain("do-admin.webp");

    const replaced = await bucket(admin).upload(path, other, {
      ...webp,
      upsert: true,
    });
    expect(replaced.error).toBeNull();
    const found = await open(path);
    expect(found).toMatchObject({ status: 200, type: "image/webp" });
    expect(found.bytes.equals(other)).toBe(true);

    const removed = await bucket(admin).remove([path]);
    expect(removed.data).toHaveLength(1);
    expect((await open(path)).status).not.toBe(200);
  });

  test("não envia SVG", async () => {
    const { error } = await bucket(admin).upload(
      `${folder}/desenho.svg`,
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      { contentType: "image/svg+xml" },
    );

    expect(error).toMatchObject({
      statusCode: "415",
      message: "mime type image/svg+xml is not supported",
    });
  });

  // Nestes dois caminhos o Storage não confere os tipos do bucket: quem barra é a política.
  test("não transforma uma foto em SVG ao copiar", async () => {
    const source = `${folder}/para-copiar.webp`;
    const copy = `${folder}/copia`;
    const sent = await bucket(admin).upload(source, original, webp);
    expect(sent.error).toBeNull();

    const send = (destinationKey: string, metadata?: { mimetype: string }) =>
      callStorage("object/copy", {
        headers: { "content-type": "application/json", "x-upsert": "true" },
        body: JSON.stringify({
          bucketId: "cardapio",
          sourceKey: source,
          destinationKey,
          copyMetadata: !metadata,
          metadata,
        }),
      });

    for (const destination of [copy, source]) {
      const refused = await send(destination, { mimetype: "image/svg+xml" });
      expect(refused.ok, destination).toBe(false);
    }
    expect((await open(copy)).status).not.toBe(200);
    expect(await open(source)).toMatchObject({ type: "image/webp" });

    expect((await send(copy)).ok).toBe(true);
    expect(await open(copy)).toMatchObject({ status: 200, type: "image/webp" });
  });

  test("não envia em partes um arquivo sem tipo", async () => {
    const start = (name: string, type?: string) => {
      const metadata = Object.entries({
        bucketName: "cardapio",
        objectName: `${folder}/${name}`,
        ...(type && { contentType: type }),
      }).map(([key, value]) => `${key} ${Buffer.from(value).toString("base64")}`);
      return callStorage("upload/resumable", {
        headers: {
          "tus-resumable": "1.0.0",
          "upload-length": String(original.length),
          "upload-metadata": metadata.join(","),
          "content-type": "application/offset+octet-stream",
        },
        body: new Uint8Array(original),
      });
    };

    expect((await start("sem-tipo.svg")).ok).toBe(false);
    expect((await open(`${folder}/sem-tipo.svg`)).status).not.toBe(200);
    expect((await start("com-tipo.webp", "image/webp")).status).toBe(201);
    expect(await open(`${folder}/com-tipo.webp`)).toMatchObject({
      status: 200,
      type: "image/webp",
    });
  });

  test("não envia foto acima de 10 MiB", async () => {
    const { error } = await bucket(admin).upload(
      `${folder}/grande.webp`,
      Buffer.alloc(10 * 1024 * 1024 + 1),
      webp,
    );

    expect(error).toMatchObject({
      statusCode: "413",
      message: "The object exceeded the maximum allowed size",
    });
  });
});
