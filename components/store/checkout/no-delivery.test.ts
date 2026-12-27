import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { useCartLines, type CartView } from "@/hooks/use-cart";
import { demoRestaurant } from "@/services/demo/restaurant";
import type { CartLine } from "@/types/cart";
import type { Restaurant } from "@/types/restaurant";
import { CheckoutScreen } from "./checkout-screen";
import { NoReceiving } from "./no-receiving";

// Os efeitos não rodam ao desenhar no servidor: só no teste que pede.
const effects = vi.hoisted(() => ({ run: false }));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useEffect: (effect: () => void, list?: unknown[]) =>
      effects.run ? effect() : react.useEffect(effect, list),
    useEffectEvent: <T extends (...args: never[]) => unknown>(callback: T) =>
      effects.run ? callback : react.useEffectEvent(callback),
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/app/(store)/checkout/actions", () => ({ placeOrder: vi.fn() }));
vi.mock("@/hooks/use-cart", () => ({
  useCart: () => null,
  useCartLines: vi.fn(),
}));

const noZones = { ...demoRestaurant.delivery, zones: [] };
const ready: CartView = { status: "ready", lines: [], retry: vi.fn() };
const loading: CartView = { status: "loading", lines: null, retry: vi.fn() };

beforeEach(() => {
  effects.run = false;
  vi.mocked(useCartLines).mockReturnValue(ready);
});

const render = (changes: Partial<Restaurant> = {}) =>
  renderToString(
    createElement(CheckoutScreen, {
      restaurant: { ...demoRestaurant, ...changes },
      acceptsOrders: true,
      header: null,
    }),
  );

test("com região e retirada, as duas escolhas e o endereço", () => {
  const html = render();

  expect(html).toContain('value="delivery"');
  expect(html).toContain('value="pickup"');
  expect(html).toContain('name="street"');
  // Onde se pede o nome e o telefone, o caminho para saber o que é feito deles.
  expect(html).toContain('href="/privacidade"');
});

test("só com retirada, não oferece entrega nem pede endereço", () => {
  const html = render({ delivery: noZones, acceptsPickup: true });

  expect(html).toContain("Retirada no balcão.");
  expect(html).not.toContain('value="delivery"');
  expect(html).not.toContain('name="street"');
  expect(html).not.toContain("Total sem a entrega");
  expect(html).toContain("Finalizar pedido");
});

test.each([ready, loading])(
  "sem entrega nem retirada, diz logo e não mostra o formulário (%#)",
  (cart) => {
    vi.mocked(useCartLines).mockReturnValue(cart);
    const html = render({ delivery: noZones, acceptsPickup: false });

    expect(html).toContain("O restaurante ainda não informou onde entrega.");
    expect(html).toMatch(/<a[^>]*href="\/carrinho"/);
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Finalizar pedido");
  },
);

test("mesmo sem formulário, procura o pedido já enviado", () => {
  effects.run = true;
  const findSent = vi.fn(async () => {});
  const lines: CartLine[] = [];
  const search = (current: CartLine[] | null) =>
    renderToString(
      createElement(NoReceiving, { phone: null, lines: current, findSent }),
    );

  // Sem os itens ainda não dá para saber o que tirar do carrinho.
  search(null);
  expect(findSent).not.toHaveBeenCalled();
  search(lines);
  expect(findSent).toHaveBeenCalledExactlyOnceWith(lines);
});
