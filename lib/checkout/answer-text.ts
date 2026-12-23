import { formatBRL } from "@/lib/calculations/money";
import { describeRefusal } from "@/lib/restaurant/quote-text";
import { SLOT_GONE } from "@/lib/validations/checkout";
import type { CartLine } from "@/types/cart";
import type { CheckoutForm, PlaceOrderResult } from "@/types/checkout";
import type { Cents } from "@/types/order";

/** O que não levou à página do pedido. */
export type Refusal = Exclude<
  PlaceOrderResult,
  { result: "created" | "existing" }
>;

export type AnswerText = {
  message: string;
  /** Campo que recebe a mesma mensagem e o foco. */
  field?: keyof CheckoutForm;
  link?: { href: string; label: string };
  /** Mostra o telefone do restaurante. */
  offersPhone?: boolean;
};

type Context = {
  /** As linhas enviadas, para dizer o nome do que saiu. */
  lines: { product: Pick<CartLine["product"], "id" | "name"> }[];
  acceptsPickup: boolean;
  /** O total que a pessoa tinha visto. */
  seenCents: Cents;
  /** O pedido era para agora, e a tela ainda tem horário para marcar. */
  canSchedule?: boolean;
};

const cart = { href: "/carrinho", label: "Ver o carrinho" };

export function describeAnswer(
  answer: Refusal,
  { lines, acceptsPickup, seenCents, canSchedule }: Context,
): AnswerText {
  switch (answer.result) {
    case "total_changed":
      return {
        message: `O total mudou de ${formatBRL(seenCents)} para ${formatBRL(answer.totalCents)}. Confira e confirme.`,
      };
    case "limited":
      return {
        message: "Muitas tentativas. Espere 15 minutos e tente de novo.",
      };
    case "invalid":
      return {
        message:
          "Não deu para enviar este pedido. Recarregue a página e tente de novo.",
      };
    case "unavailable":
      return {
        message:
          "Não deu para confirmar o envio. O carrinho está guardado, e tentar de novo não duplica o pedido.",
        offersPhone: true,
      };
  }

  switch (answer.reason) {
    case "closed":
      if (canSchedule) {
        return {
          message:
            "O restaurante não está recebendo pedidos para agora. Dá para escolher um horário.",
          field: "when",
        };
      }
      return {
        message:
          "O restaurante não está recebendo pedidos agora. O carrinho fica guardado.",
      };
    case "items": {
      const names = new Set(
        lines
          .filter(({ product }) => answer.productIds.includes(product.id))
          .map(({ product }) => product.name),
      );
      const list = new Intl.ListFormat("pt-BR").format(names);
      return {
        message: list
          ? `Mudou ou saiu do cardápio: ${list}. Confira o carrinho.`
          : "Um item do carrinho mudou ou saiu do cardápio. Confira o carrinho.",
        link: cart,
      };
    }
    case "not_served":
      return {
        message: describeRefusal("not_served", {
          acceptsPickup,
          hasNeighborhood: true,
        }),
        field: "cep",
      };
    case "pickup":
      return {
        message: "A retirada não está disponível.",
        field: "receiving",
      };
    case "payment":
      return {
        message: "Essa forma de pagamento não está disponível. Escolha outra.",
        field: "payment",
      };
    case "change":
      return {
        message: `O total é ${formatBRL(answer.totalCents)}. Confira o valor do troco.`,
        field: "changeFor",
      };
    case "below_minimum":
      return {
        message: `Faltam ${formatBRL(answer.missingCents)} para o pedido mínimo.`,
        link: { href: "/cardapio", label: "Ver o cardápio" },
      };
    case "schedule":
      return { message: SLOT_GONE, field: "scheduledFor" };
  }
}
