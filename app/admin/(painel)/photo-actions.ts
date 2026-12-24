"use server";

import { z } from "zod";
import { NOT_A_PHOTO } from "@/lib/photos/photo-rules";
import {
  EXTENSIONS,
  PHOTO_FOLDERS,
  type PhotoType,
} from "@/lib/validations/photo";
import { savePanel } from "@/services/panel-save";
import { signPhotoUpload, type SignedPhoto } from "@/services/photos";
import type { PhotoFolder, SaveResult } from "@/types/panel";

const types = Object.keys(EXTENSIONS) as PhotoType[];
const signSchema = z.tuple([
  z.enum(PHOTO_FOLDERS),
  z.enum(types, NOT_A_PHOTO),
]);

/** O endereço para o aparelho enviar uma foto direto ao Storage. */
export async function signPhoto(
  folder: PhotoFolder,
  type: string,
): Promise<SaveResult<never, SignedPhoto>> {
  return savePanel(signSchema, [folder, type], async (input) => ({
    ok: true,
    data: await signPhotoUpload(...input),
  }));
}
