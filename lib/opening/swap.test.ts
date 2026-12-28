import { describe, expect, it } from "vitest";
import { curtain, swapPose } from "./swap";

const instants = Array.from({ length: 201 }, (_, step) => step / 200);

describe("ritmo da cortina", () => {
  it("vai de fechada a aberta, sem nunca voltar", () => {
    expect(curtain(0)).toBe(0);
    expect(curtain(1)).toBe(1);
    const path = instants.map(curtain);
    expect(path).toEqual([...path].sort((a, b) => a - b));
  });

  it("hesita na primeira metade e varre o palco em um décimo do tempo", () => {
    expect(curtain(0.485)).toBeCloseTo(0.158);
    expect(curtain(0.62)).toBeCloseTo(0.825);
  });

  it("fora do tempo fica na ponta mais próxima", () => {
    expect(curtain(-1)).toBe(0);
    expect(curtain(2)).toBe(1);
  });
});

describe("pose da troca", () => {
  const WIDTH = 1280;

  it("começa com a cena velha inteira e termina com a nova inteira", () => {
    for (const direction of [1, -1] as const) {
      const start = swapPose(0, direction, WIDTH, 1);
      expect(start.leaving).toBe(0);
      expect(start.entering).toBe(direction * WIDTH);
      expect(start.drift).toBe(0);

      const end = swapPose(1, direction, WIDTH, 1);
      expect(end.leaving).toBe(-direction * WIDTH);
      expect(end.entering).toBe(0);
      expect(Object.values(end.approach).map(Math.abs)).toEqual([
        0, 0, 0, 0, 0,
      ]);
    }
  });

  it("as duas janelas nunca deixam fresta nem se sobrepõem", () => {
    for (const direction of [1, -1] as const) {
      for (const progress of instants) {
        const { leaving, entering } = swapPose(progress, direction, 411.4, 2.625);
        expect(entering - leaving).toBeCloseTo(direction * 411.4);
      }
    }
  });

  it("corta sempre em um pixel inteiro do aparelho", () => {
    for (const progress of instants) {
      const { leaving } = swapPose(progress, 1, 390, 3);
      expect(leaving * 3).toBeCloseTo(Math.round(leaving * 3));
    }
  });

  it("a borda em chamas acompanha o corte e olha para o lado descoberto", () => {
    const next = swapPose(0.6, 1, 1000, 1);
    expect(next.fire.at * 1000).toBeCloseTo(1000 + next.leaving, -1);
    expect(next.fire.side).toBe(1);

    const previous = swapPose(0.6, -1, 1000, 1);
    expect(previous.fire.at * 1000).toBeCloseTo(previous.leaving, -1);
    expect(previous.fire.side).toBe(-1);
  });

  it("não há fogo na borda com a cortina parada", () => {
    expect(swapPose(0, 1, WIDTH, 1).fire.heat).toBe(0);
    expect(swapPose(1, 1, WIDTH, 1).fire.heat).toBe(0);
    expect(swapPose(0.55, 1, WIDTH, 1).fire.heat).toBe(1);
  });

  it("o que está mais perto de quem olha vem de mais longe", () => {
    const { approach } = swapPose(0.55, 1, WIDTH, 1);
    expect(approach.burger).toBeLessThan(approach.word);
    expect(approach.word).toBeLessThan(approach.pieces);
    expect(approach.pieces).toBeLessThan(approach.corners);
  });
});
