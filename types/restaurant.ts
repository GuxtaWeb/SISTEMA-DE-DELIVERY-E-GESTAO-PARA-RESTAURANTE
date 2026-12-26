import type { LogoLook } from "@/lib/brand/logo-plate";
import type { Picture } from "./catalog";
import type { Cents } from "./order";

/** Domingo é 0, como em Date.getDay(). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Horários no formato "18:00", no fuso do restaurante. */
export type Shift = {
  weekday: Weekday;
  opensAt: string;
  /** Igual ou anterior à abertura significa que o turno termina no dia seguinte. */
  closesAt: string;
};

/** "schedule" segue os turnos; "open" e "closed" são o botão manual do dono. */
export type OperationMode = "schedule" | "open" | "closed";

export type Operation = {
  mode: OperationMode;
  shifts: Shift[];
  /** Nome IANA, como "America/Sao_Paulo". */
  timeZone: string;
  /** Até quantos dias à frente dá para marcar. Null: não agenda. */
  scheduleDays: number | null;
};

export type NextOpening = {
  /** 0 é hoje, 1 é amanhã. */
  daysAhead: number;
  weekday: Weekday;
  opensAt: string;
};

export type StoreStatus =
  | { isOpen: true; closesAt: string | null }
  | {
      isOpen: false;
      nextOpening: NextOpening | null;
      /** Segue os horários, mas nenhum foi cadastrado. */
      isMissingHours?: true;
    };

/** Faixa inclusiva, só com os 8 dígitos. */
export type CepRange = { from: string; to: string };

export type DeliveryZone = {
  id: string;
  name: string;
  neighborhoods: string[];
  cepRanges: CepRange[];
  /** Null usa a taxa padrão. Zero é entrega grátis. */
  feeCents: Cents | null;
  /** Null usa o pedido mínimo padrão. */
  minOrderCents: Cents | null;
  etaMinutes: number | null;
  isActive: boolean;
};

export type DeliveryArea = {
  /** Faixas de CEP da cidade. Nome de bairro só vale dentro delas. */
  cityCepRanges: CepRange[];
  zones: DeliveryZone[];
  defaultFeeCents: Cents;
  defaultMinOrderCents: Cents;
};

export type DeliveryQuote =
  | {
      status: "served";
      zoneId: string;
      zoneName: string;
      feeCents: Cents;
      minOrderCents: Cents;
      etaMinutes: number | null;
    }
  | { status: "invalid_cep" | "outside_city" | "not_served" };

export type PaymentMethod = "pix" | "cash" | "card";

/** O que a loja precisa saber do restaurante. Null é o que ele ainda não informou. */
export type Restaurant = {
  /** Sem nome ou descrição no banco, valem os de config/brand.ts. */
  name: string;
  description: string;
  logo: Picture | null;
  /** Só dígitos com DDD, ou já escrito. */
  whatsapp: string | null;
  /** Cardápio, preços e horários são de exemplo: a tela precisa dizer isso. */
  isDemo: boolean;
  operation: Operation;
  delivery: DeliveryArea;
  acceptsPickup: boolean;
  pickupMinutes: number | null;
  payments: PaymentMethod[];
  phone: string | null;
  address: string | null;
};

/** O logotipo já olhado: sobre que placa vai e que parte dele aparece. */
export type BrandLogo = Picture & LogoLook;

/** Como o restaurante se apresenta. */
export type Brand = Pick<Restaurant, "name" | "description"> & {
  logo: BrandLogo | null;
};

/** O que o carrinho precisa saber para calcular a entrega. */
export type Fulfillment = Pick<Restaurant, "delivery" | "acceptsPickup">;
