import type { PhotoValue } from "@/lib/photos/photo-upload";
import type { Enums } from "./database";
import type { Cents } from "./order";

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

export type PixKeyType = Enums<"pix_key_type">;

export type PaymentForm = {
  pix: boolean;
  cash: boolean;
  card: boolean;
  /** "" enquanto não se escolheu. */
  pixKeyType: PixKeyType | "";
  pixKey: string;
  pixName: string;
  pixCity: string;
};

/** CEP com ou sem máscara. `to` vazio é um CEP só. */
export type CepRangeForm = { from: string; to: string };

export type DeliveryForm = {
  acceptsPickup: boolean;
  cityCepRanges: CepRangeForm[];
  /** Obrigatório ao salvar; 0 é grátis. */
  defaultFeeCents: Cents | null;
  /** Obrigatório ao salvar; 0 é sem mínimo. */
  defaultMinOrderCents: Cents | null;
};

export type ZoneForm = {
  name: string;
  /** Um bairro por linha (vírgula e ponto e vírgula também separam). */
  neighborhoods: string;
  cepRanges: CepRangeForm[];
  /** Null é a taxa padrão; 0 é grátis. */
  feeCents: Cents | null;
  /** Null é o mínimo padrão. */
  minOrderCents: Cents | null;
  /** "" não informa; de 1 a 240. */
  etaMinutes: string;
  isActive: boolean;
};
