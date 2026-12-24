import type { PhotoValue } from "@/lib/photos/photo-upload";

/** As Configurações do restaurante como digitadas na tela. Vazio é "não informado". */
export type SettingsForm = {
  name: string;
  description: string;
  phone: string;
  whatsapp: string;
  address: string;
  /** Minutos. */
  pickupMinutes: string;
  acceptsSchedule: boolean;
  /** Até quantos dias à frente. */
  scheduleDays: string;
  /** Null é a loja só com o nome. */
  logo: PhotoValue | null;
};
