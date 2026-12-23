import type { Cart } from "./cart";
import type { Cents, PublicOrderItem } from "./order";
import type { PaymentMethod } from "./restaurant";

export type Address = {
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  complement: string;
  reference: string;
};

/** Os campos da tela: tudo texto, inclusive o que ainda está pela metade. */
export type CheckoutForm = Address & {
  name: string;
  phone: string;
  receiving: "delivery" | "pickup";
  payment: PaymentMethod | "";
  changeFor: string;
  when: "now" | "later";
  /** Instante em ISO; "" enquanto não há escolha. */
  scheduledFor: string;
};

/** O que vai no pedido, já conferido. Telefone e CEP só com números. */
export type CheckoutDetails = {
  name: string;
  phone: string;
  /** Null quando é para retirar no balcão. */
  address: Address | null;
  payment: PaymentMethod;
  /** Null quando não precisa de troco. */
  changeForCents: Cents | null;
  /** Instante em ISO. Null é o quanto antes. */
  scheduledFor: string | null;
};

/** O que o navegador manda para gravar. Preço nenhum: `seenTotalCents` só serve para comparar. */
export type OrderRequest = {
  /** Repetir a chave devolve o mesmo pedido. */
  key: string;
  seenTotalCents: Cents;
  details: CheckoutDetails;
  items: Cart;
};

export type PlaceOrderResult =
  | { result: "created"; token: string }
  /** `items` é o que o pedido levou; ausente, não deu para ler. */
  | { result: "existing"; token: string; items?: PublicOrderItem[] }
  | { result: "total_changed"; totalCents: Cents }
  | {
      result: "refused";
      reason: "closed" | "not_served" | "pickup" | "payment" | "schedule";
    }
  | { result: "refused"; reason: "items"; productIds: string[] }
  | { result: "refused"; reason: "below_minimum"; missingCents: Cents }
  | { result: "refused"; reason: "change"; totalCents: Cents }
  | { result: "limited" | "unavailable" | "invalid" };
