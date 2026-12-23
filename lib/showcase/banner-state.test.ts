import { describe, expect, test } from "vitest";
import {
  bannerReducer,
  initialBanner,
  isWanted,
  seatOf,
  type BannerAction,
  type BannerState,
} from "./banner-state";

const COUNT = 4;

function play(actions: BannerAction[], from: BannerState = initialBanner) {
  return actions.reduce(
    (state, action) => bannerReducer(state, action, COUNT),
    from,
  );
}

const next: BannerAction = { type: "step", direction: 1 };
const previous: BannerAction = { type: "step", direction: -1 };
const settled: BannerAction = { type: "settled" };

describe("com a cena parada", () => {
  test("a seta leva ao próximo e lembra de onde saiu", () => {
    expect(play([next])).toEqual({
      index: 1,
      leaving: 0,
      direction: 1,
      queued: null,
    });
  });

  test("dá a volta nas duas pontas", () => {
    expect(play([previous]).index).toBe(3);
    expect(play([next], { ...initialBanner, index: 3 }).index).toBe(0);
  });

  test("o traço indicador vai pelo caminho mais curto", () => {
    expect(play([{ type: "goTo", index: 3 }])).toMatchObject({
      index: 3,
      direction: -1,
    });
    expect(play([{ type: "goTo", index: 1 }])).toMatchObject({
      index: 1,
      direction: 1,
    });
  });

  test("tocar no traço do slide atual não faz nada", () => {
    expect(play([{ type: "goTo", index: 0 }])).toBe(initialBanner);
  });

  test("com um slide só, nada se move", () => {
    expect(bannerReducer(initialBanner, next, 1)).toBe(initialBanner);
  });
});

describe("durante a troca", () => {
  test("um segundo gesto espera a vez", () => {
    const state = play([next, next]);

    expect(state).toMatchObject({ index: 1, leaving: 0, queued: next });
  });

  test("do terceiro em diante é ignorado", () => {
    expect(play([next, next, previous, next, previous])).toMatchObject({
      index: 1,
      queued: next,
    });
  });

  test("ao assentar, o gesto guardado começa na hora", () => {
    expect(play([next, next, settled])).toEqual({
      index: 2,
      leaving: 1,
      direction: 1,
      queued: null,
    });
  });

  test("ao assentar sem fila, a cena descansa", () => {
    expect(play([next, settled])).toEqual({
      index: 1,
      leaving: null,
      direction: 1,
      queued: null,
    });
  });

  test("traço guardado que aponta para onde já chegou não repete a cena", () => {
    expect(play([next, { type: "goTo", index: 1 }, settled])).toMatchObject({
      index: 1,
      leaving: null,
    });
  });

  test("cinquenta cliques seguidos terminam em um estado são", () => {
    const clicks = Array.from({ length: 50 }, () => next);

    expect(play([...clicks, settled, settled])).toEqual({
      index: 2,
      leaving: null,
      direction: 1,
      queued: null,
    });
  });
});

describe("seatOf", () => {
  test("o atual no centro, os vizinhos dos lados, o resto fora", () => {
    expect([0, 1, 2, 3].map((slide) => seatOf(slide, 0, 4))).toEqual([
      "center",
      "right",
      "away",
      "left",
    ]);
  });

  test("com três, todos aparecem", () => {
    expect([0, 1, 2].map((slide) => seatOf(slide, 2, 3))).toEqual([
      "right",
      "left",
      "center",
    ]);
  });

  test("com dois, o outro não pode estar dos dois lados: fica fora", () => {
    expect([0, 1].map((slide) => seatOf(slide, 0, 2))).toEqual([
      "center",
      "away",
    ]);
  });
});

describe("isWanted", () => {
  test("quem entra e quem sai têm foto em toda troca", () => {
    let state = initialBanner;

    for (let swap = 0; swap < 2 * COUNT; swap++) {
      // A próxima troca chega antes de a anterior repousar: só os vizinhos.
      state = play([next], state);
      const { index, leaving } = state;

      expect(isWanted(index, state, "near", COUNT)).toBe(true);
      expect(isWanted(leaving!, state, "near", COUNT)).toBe(true);
      state = play([settled], state);
    }
  });
});
