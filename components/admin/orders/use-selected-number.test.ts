import { afterEach, expect, test, vi } from "vitest";
import { useSelectedNumber } from "./use-selected-number";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("pedido=142"),
}));

const history = {
  state: { openedOrder: true, __NA: true } as object | null,
  pushState: vi.fn(),
  replaceState: vi.fn(),
  back: vi.fn(),
};
vi.stubGlobal("window", { history, location: { pathname: "/admin/pedidos" } });

afterEach(() => vi.clearAllMocks());

// Com o __NA no estado, o Next ignora a mudança e o detalhe fica no anterior.
test("trocar de pedido não repassa o estado interno do Next", () => {
  useSelectedNumber().open(139, true);

  expect(history.replaceState).toHaveBeenCalledWith(
    { openedOrder: true },
    "",
    "?pedido=139",
  );
});

test("fechar volta um passo só para quem abriu pela lista", () => {
  useSelectedNumber().close();
  expect(history.back).toHaveBeenCalledOnce();

  history.state = null;
  useSelectedNumber().close();
  expect(history.back).toHaveBeenCalledOnce();
  expect(history.replaceState).toHaveBeenCalledWith(null, "", "/admin/pedidos");
});
