import { signPhoto } from "@/app/admin/(painel)/photo-actions";
import { SAVE_FAILED } from "@/lib/panel/save";
import type { PhotoFolder } from "@/types/panel";
import { NotAPhotoError, SendRefusedError } from "./photo-rules";
import type { SendPhoto } from "./photo-upload";

export const PHOTO_TOO_BIG =
  "Esta foto é grande demais. Escolha outra, com até 10 MB.";

/** O nome nunca se repete: a foto pode ficar um ano guardada. */
const CACHE_SECONDS = "31536000";

/** O Storage às vezes responde 400 e põe o código de verdade no corpo. */
function uploadError(status: number, body: string): Error {
  let code = status;
  try {
    code = Number(JSON.parse(body).statusCode) || status;
  } catch {
    // Corpo que não é JSON: vale o status.
  }
  if (code === 413) return new NotAPhotoError(PHOTO_TOO_BIG);
  if (code === 415) return new NotAPhotoError();
  return new Error(`O envio foi recusado (${code}).`);
}

/** Por XMLHttpRequest: o `fetch` não conta o andamento do envio. */
function put(
  url: string,
  photo: Blob,
  { signal, onProgress }: Parameters<SendPhoto>[1],
) {
  // O mesmo corpo do `uploadToSignedUrl` do supabase-js.
  const body = new FormData();
  body.append("cacheControl", CACHE_SECONDS);
  body.append("", photo);

  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    const fail = (error: Error) => {
      signal.removeEventListener("abort", abort);
      reject(error);
    };

    request.open("PUT", url);
    request.setRequestHeader("x-upsert", "false");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      if (request.status < 200 || request.status >= 300) {
        return fail(uploadError(request.status, request.responseText));
      }
      signal.removeEventListener("abort", abort);
      resolve();
    };
    request.onerror = () => fail(new Error("Sem conexão."));
    request.onabort = () => fail(new Error("Envio cancelado."));
    signal.addEventListener("abort", abort);
    request.send(body);
  });
}

function sender(folder: PhotoFolder): SendPhoto {
  return async ({ blob, width, height, type }, options) => {
    const signed = await signPhoto(folder, type);
    if (!signed.ok) {
      // "Não deu para salvar" não diz nada aqui: vale o aviso comum do envio.
      if (signed.error === SAVE_FAILED) throw new Error(signed.error);
      throw new SendRefusedError(signed.error);
    }
    // Cancelado enquanto assinava: nada é enviado.
    options.signal.throwIfAborted();

    const { path, uploadUrl, src } = signed.data;
    await put(uploadUrl, blob, options);
    return { path, width, height, src };
  };
}

/** Uma função por pasta, sempre a mesma entre renders. */
const SENDERS: Record<PhotoFolder, SendPhoto> = {
  produtos: sender("produtos"),
  opcoes: sender("opcoes"),
  banner: sender("banner"),
  marca: sender("marca"),
};

/** O que o `PhotoField` recebe em `upload`. */
export const sendPhotoTo = (folder: PhotoFolder): SendPhoto => SENDERS[folder];
