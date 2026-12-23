import type { Cents } from "./order";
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
};
