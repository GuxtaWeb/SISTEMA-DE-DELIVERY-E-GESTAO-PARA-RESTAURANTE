import { readFile } from "node:fs/promises";
import { join, sep } from "node:path";
import sharp from "sharp";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { photoBaseUrl } from "@/lib/supabase/storage";

export type PhotoLimits = { timeoutMs: number; maxBytes: number };

const DEFAULT_LIMITS: PhotoLimits = {
  timeoutMs: 10_000,
  maxBytes: 10 * 1024 * 1024,
};
const MAX_PIXELS = 50_000_000;

/**
 * Os bytes da foto, já conferidos. Qualquer problema vira erro. O endereço
 * fica fora da mensagem porque pode levar uma chave de acesso.
 */
export async function loadPhoto(
  src: string,
  limits: PhotoLimits = DEFAULT_LIMITS,
): Promise<Buffer> {
  const photo = src.startsWith("/")
    ? await readDemoPhoto(src)
    : await download(src, limits);
  await checkImage(photo);
  return photo;
}

/**
 * Foto da demonstração, lida no build, quando todo prato fica pronto
 * (generateStaticParams). Depois de publicar, não conte com ela: a Vercel
 * serve public/ por fora das funções.
 */
async function readDemoPhoto(src: string): Promise<Buffer> {
  const root = join(process.cwd(), "public");
  const path = join(process.cwd(), "public", src);
  if (!path.startsWith(root + sep)) {
    throw new Error("Foto recusada: caminho fora de public/");
  }
  return readFile(path);
}

async function download(
  src: string,
  { timeoutMs, maxBytes }: PhotoLimits,
): Promise<Buffer> {
  if (!URL.canParse(src)) throw new Error("Foto recusada: endereço inválido");
  // Já normalizado, para um ".." não sair da pasta depois de conferido.
  const { href } = new URL(src);
  const supabase = getSupabaseEnv();
  if (!supabase || !href.startsWith(photoBaseUrl(supabase.url))) {
    throw new Error("Foto recusada: endereço fora do armazenamento de fotos");
  }

  try {
    const response = await fetch(href, {
      redirect: "error",
      // Obrigatório: no build, o Next guarda sozinho no fetch-cache qualquer
      // resposta 200, mesmo a que não é foto.
      cache: "no-store",
      // Vale também para a leitura do corpo.
      signal: AbortSignal.timeout(timeoutMs),
    });
    return await readBody(response, maxBytes);
  } catch (error) {
    throw new Error(`Foto não baixada: ${reasonOf(error)}`, { cause: error });
  }
}

async function readBody(response: Response, maxBytes: number) {
  const type = response.headers.get("content-type") ?? "ausente";
  const refusal = !response.ok
    ? `status ${response.status}`
    : !type.toLowerCase().startsWith("image/")
      ? `content-type ${type}`
      : null;
  if (refusal) {
    await response.body?.cancel();
    throw new Error(refusal);
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  // Os tipos do DOM não dizem, mas no Node o corpo se lê aos pedaços.
  const body = response.body as unknown as AsyncIterable<Uint8Array> | null;
  // Sair do laço com erro cancela o resto do download.
  for await (const chunk of body ?? []) {
    total += chunk.length;
    if (total > maxBytes) throw new Error("arquivo grande demais");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function reasonOf(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (error.name === "TimeoutError") return "tempo esgotado";
  // O fetch esconde o motivo em `cause`.
  return error.cause instanceof Error
    ? `${error.message} (${error.cause.message})`
    : error.message;
}

/** O content-type é só o que o servidor diz; aqui se confere o arquivo. */
async function checkImage(photo: Buffer) {
  const { format, compression, width, height } = await sharp(photo)
    .metadata()
    .catch((cause) => {
      throw new Error("Foto recusada: não é uma imagem", { cause });
    });

  const accepted =
    ["jpeg", "png", "webp"].includes(format) ||
    (format === "heif" && compression === "av1");
  if (!accepted) throw new Error(`Foto recusada: formato ${format}`);
  if (width * height > MAX_PIXELS) {
    throw new Error("Foto recusada: pixels demais");
  }
}
