import { hasDelivery } from "@/lib/calculations/delivery";
import { getStoreStatus } from "@/lib/calculations/store-hours";
import type {
  DeliveryArea,
  Operation,
  PaymentMethod,
} from "@/types/restaurant";

/* O que falta no cadastro para a loja poder abrir. */

/** "hidden": existe, mas o visitante não vê. */
export type Registered = "none" | "hidden" | "visible";

/** O cadastro como está no banco, sem o nome de reserva da marca. */
export type StoreSetup = {
  name: string | null;
  phone: string | null;
  address: string | null;
  categories: Registered;
  /** Combo conta: a loja o mostra pela mesma regra. */
  products: Registered;
  hasHours: boolean;
  acceptsPickup: boolean;
  area: DeliveryArea;
  payments: PaymentMethod[];
};

type Missing = {
  /** Como entra na frase "Falta cadastrar: …". */
  what: string;
  text: string;
  href: string;
  label: string;
};

export type SetupStep = {
  id: "restaurant" | "menu" | "hours" | "delivery" | "payment";
  title: string;
  /** Null quando está pronto. */
  missing: Missing | null;
};

/** Os cinco passos, sempre na mesma ordem. */
export function listSetup(setup: StoreSetup): SetupStep[] {
  return [
    {
      id: "restaurant",
      title: "Nome e telefone",
      missing: missingContact(setup),
    },
    {
      id: "menu",
      title: "Uma categoria e um produto",
      missing: missingMenu(setup),
    },
    {
      id: "hours",
      title: "Horários de funcionamento",
      missing: setup.hasHours
        ? null
        : {
            what: "os horários de funcionamento",
            text: "Diga em que dias e horas o restaurante funciona.",
            href: "/admin/configuracoes/horarios",
            label: "Cadastrar horários",
          },
    },
    {
      id: "delivery",
      title: "Entrega ou retirada",
      missing: missingDelivery(setup),
    },
    {
      id: "payment",
      title: "Formas de pagamento",
      missing:
        setup.payments.length > 0
          ? null
          : {
              what: "uma forma de pagamento",
              text: "Escolha ao menos uma forma de receber.",
              href: "/admin/configuracoes/pagamento",
              label: "Escolher pagamento",
            },
    },
  ];
}

function missingContact({ name, phone }: StoreSetup): Missing | null {
  const link = { href: "/admin/configuracoes" };
  if (name?.trim()) {
    if (phone?.trim()) return null;
    return {
      ...link,
      what: "o telefone",
      text: "Falta o telefone, para o cliente falar com o restaurante.",
      label: "Informar telefone",
    };
  }
  if (phone?.trim()) {
    return {
      ...link,
      what: "o nome do restaurante",
      text: "Falta o nome do restaurante, que aparece em toda a loja.",
      label: "Informar nome",
    };
  }
  return {
    ...link,
    what: "o nome e o telefone",
    text: "Diga como o restaurante se chama e em que telefone atende.",
    label: "Informar nome e telefone",
  };
}

function missingMenu({ categories, products }: StoreSetup): Missing | null {
  if (products === "visible") return null;
  if (categories === "none") {
    return {
      what: "uma categoria e um produto",
      text: "Comece por uma categoria, como Lanches ou Bebidas. Depois, coloque um produto nela.",
      href: "/admin/categorias/nova",
      label: "Criar categoria",
    };
  }
  if (categories === "hidden") {
    return {
      what: "uma categoria que apareça no cardápio",
      text: "Suas categorias estão escondidas. Enquanto isso, nada do que está nelas aparece no cardápio.",
      href: "/admin/categorias",
      label: "Ver as categorias",
    };
  }
  if (products === "none") {
    return {
      what: "um produto",
      text: "A categoria já existe. Falta um produto nela.",
      href: "/admin/produtos/novo",
      label: "Criar produto",
    };
  }
  return {
    what: "um produto que apareça no cardápio",
    text: "Seus produtos estão escondidos, ou em uma categoria escondida.",
    href: "/admin/produtos",
    label: "Ver os produtos",
  };
}

function missingDelivery({
  acceptsPickup,
  address,
  area,
}: StoreSetup): Missing | null {
  if (hasDelivery(area)) return null;
  if (acceptsPickup) {
    if (address?.trim()) return null;
    return {
      what: "o endereço",
      text: "Sua loja só tem retirada. Falta o endereço, para o cliente saber aonde ir.",
      href: "/admin/configuracoes",
      label: "Informar endereço",
    };
  }
  const link = { href: "/admin/configuracoes/entrega" };
  // Os bairros já estão lá: o que falta é dizer de que cidade são.
  const needsCity = area.zones.some(
    ({ isActive, neighborhoods }) => isActive && neighborhoods.length > 0,
  );
  return needsCity
    ? {
        ...link,
        what: "os CEPs da cidade",
        text: "Sua região só tem bairros. Sem os CEPs da cidade, nenhum endereço é aceito.",
        label: "Informar CEPs da cidade",
      }
    : {
        ...link,
        what: "a entrega ou a retirada",
        text: "Cadastre uma região de entrega ou aceite a retirada no balcão.",
        label: "Escolher entrega ou retirada",
      };
}

/** Por que a loja não abre. Null quando nada falta. */
export function describeMissing(steps: SetupStep[]): string | null {
  const missing = steps.flatMap(({ missing }) => missing?.what ?? []);
  if (missing.length === 0) return null;
  return `A loja ainda não pode abrir. Falta cadastrar: ${missing.join("; ")}.`;
}

/**
 * O que a lista do início diz da loja. Com horários cadastrados ela abre
 * sozinha, mesmo com o resto faltando.
 */
export function describeSetup(operation: Operation, now: Date): string {
  const status = getStoreStatus(operation, now);
  if (status.isOpen) {
    return "Sua loja já aparece aberta para os clientes, mesmo com o cadastro incompleto. Termine o que falta, ou feche a loja até terminar.";
  }
  return status.nextOpening
    ? "Sua loja está fechada agora, mas abre sozinha no próximo horário, mesmo com o cadastro incompleto."
    : "Sua loja está fechada. Ela só pode abrir quando tudo isto estiver pronto.";
}
