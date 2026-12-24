import "server-only";
import { randomUUID } from "node:crypto";
import { NOT_A_PHOTO, photoKind } from "@/lib/photos/photo-rules";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSecretClient } from "@/lib/supabase/secret";
import type { createClient } from "@/lib/supabase/server";
import {
  EXTENSIONS,
  isUploadedPath,
  PHOTO_MISSING,
  type PhotoType,
} from "@/lib/validations/photo";
import type { PhotoFolder, PhotoRef } from "@/types/panel";
import { photoUrl } from "./db/shared-rows";

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

export type SignedPhoto = { path: string; uploadUrl: string; src: string };

/** Só depois de conferido o papel: a chave secreta passa por cima da RLS. */
export async function signPhotoUpload(
  folder: PhotoFolder,
  type: PhotoType,
): Promise<SignedPhoto> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");

  // Nome sorteado aqui: quem envia não escolhe onde grava.
  const path = `${folder}/${randomUUID()}.${EXTENSIONS[type]}`;
  const { data, error } = await createSecretClient(env.url)
    .storage.from("cardapio")
    .createSignedUploadUrl(path);
  if (error) throw error;

  return { path, uploadUrl: data.signedUrl, src: photoUrl(env.url, path) };
}

/**
 * Confere a foto que veio com o cadastro. Devolve o texto do erro, ou null
 * quando pode gravar. Falha de rede ou do banco lança.
 */
export async function confirmPhoto(
  supabase: Client,
  folder: PhotoFolder,
  photo: PhotoRef | null,
  currentPath: string | null,
): Promise<string | null> {
  if (!photo || photo.path === currentPath) return null;
  if (!isUploadedPath(photo.path, folder)) return PHOTO_MISSING;

  const { data, error } = await supabase.storage
    .from("cardapio")
    .download(photo.path);
  if (error) {
    const { statusCode } = error as { statusCode?: string };
    if (statusCode === "404") return PHOTO_MISSING;
    throw error;
  }

  // Pelo conteúdo: o tipo declarado no envio pode mentir.
  const kind = photoKind(
    new Uint8Array(await data.slice(0, 16).arrayBuffer()),
  );
  const extension =
    kind === "webp" || kind === "png" || kind === "jpeg"
      ? EXTENSIONS[`image/${kind}`]
      : null;
  return photo.path.endsWith(`.${extension}`) ? null : NOT_A_PHOTO;
}

/** Alguma linha ainda cita a foto? Na dúvida, lança. */
async function isInUse(supabase: Client, path: string) {
  const count = { count: "exact", head: true } as const;
  const inList = JSON.stringify([{ path }]);
  const answers = await Promise.all([
    supabase.from("products").select("image_path", count).eq("image_path", path),
    supabase
      .from("product_options")
      .select("image_path", count)
      .eq("image_path", path),
    supabase
      .from("featured_slides")
      .select("image_path", count)
      .eq("image_path", path),
    supabase
      .from("restaurant_settings")
      .select("logo_path", count)
      .eq("logo_path", path),
    supabase
      .from("featured_slides")
      .select("ingredients", count)
      .contains("ingredients", inList),
    supabase
      .from("featured_slides")
      .select("particles", count)
      .contains("particles", inList),
  ]);

  for (const { error } of answers) if (error) throw error;
  // Só zero libera: contagem que não veio não é zero.
  return answers.some(({ count }) => count !== 0);
}

/**
 * Chamada depois de o cadastro ser salvo. Nunca lança: foto sobrando não desfaz
 * o que foi gravado.
 */
export async function removeOldPhoto(
  supabase: Client,
  oldPath: string | null,
  newPath: string | null,
): Promise<void> {
  // Só o que o painel enviou: a foto da demonstração não se apaga.
  if (!oldPath || oldPath === newPath || !isUploadedPath(oldPath)) return;

  try {
    if (await isInUse(supabase, oldPath)) return;
    // Com a sessão de quem salvou: a RLS confere o papel de novo.
    const { error } = await supabase.storage
      .from("cardapio")
      .remove([oldPath]);
    if (error) throw error;
  } catch (error) {
    const { code, statusCode } = (error ?? {}) as {
      code?: string;
      statusCode?: string;
    };
    console.error("Não foi possível apagar a foto antiga.", {
      code: code ?? statusCode,
    });
  }
}
