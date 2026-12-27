import { createElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { SalesChart } from "./sales-chart";
import { SalesChartSlot } from "./sales-chart-slot";

const drawn = vi.hoisted(() => ({ props: {} as Record<string, object> }));

// O desenho de verdade precisa de medida de tela: aqui só o que se pede a ele.
vi.mock("recharts", () => {
  const part = (name: string) => (props: { children?: ReactNode }) => {
    drawn.props[name] = props;
    return props.children ?? null;
  };
  return Object.fromEntries(
    ["Bar", "BarChart", "CartesianGrid", "ResponsiveContainer", "Tooltip"]
      .concat("XAxis", "YAxis")
      .map((name) => [name, part(name)]),
  );
});

afterEach(() => vi.unstubAllGlobals());

const points = [{ at: "2026-12-24T18:00", orders: 2, salesCents: 5000 }];
const draw = (reducesMotion: boolean) => {
  vi.stubGlobal("matchMedia", () => ({ matches: reducesMotion }));
  return renderToString(createElement(SalesChart, { points, step: "hour" }));
};

test("é enfeite para o leitor de tela, sem nada focável", () => {
  expect(draw(false)).toContain('aria-hidden="true"');
  expect(drawn.props.BarChart).toMatchObject({
    accessibilityLayer: false,
    data: [{ label: "18h", orders: 2, salesCents: 5000 }],
  });
  expect(drawn.props.Bar).toMatchObject({
    fill: "var(--primary)",
    maxBarSize: 40,
    isAnimationActive: true,
  });
  // A cor do texto em volta: o contraste forçado a troca, e a letra segue legível.
  for (const axis of [drawn.props.XAxis, drawn.props.YAxis]) {
    expect(axis).toMatchObject({ tick: { fill: "currentColor" } });
  }
  // O lugar das datas acompanha a letra; na de sempre, é o padrão do Recharts.
  expect(drawn.props.XAxis).toMatchObject({ height: 30, tickMargin: 2 });
});

test("quem pede menos movimento não vê animação", () => {
  draw(true);

  expect(drawn.props.Bar).toMatchObject({ isAnimationActive: false });
  expect(drawn.props.Tooltip).toMatchObject({ isAnimationActive: false });
});

test("enquanto baixa, o lugar já tem a altura do gráfico", () => {
  const html = renderToString(
    createElement(SalesChartSlot, { points, step: "hour" }),
  );

  expect(html).toMatch(/aria-hidden="true" class="h-56/);
});
