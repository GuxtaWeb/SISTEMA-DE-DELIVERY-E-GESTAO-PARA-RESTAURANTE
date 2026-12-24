import { describe, expect, test } from "vitest";
import {
  autoScrollSpeed,
  dropIndex,
  keyIndex,
  moveItem,
  rowShifts,
} from "./reorder";

/** Alturas diferentes, com 8 de folga entre as linhas. */
const rows = [
  { top: 0, height: 40 },
  { top: 48, height: 100 },
  { top: 156, height: 40 },
  { top: 204, height: 60 },
];

describe("reordenar", () => {
  test("tira de um lugar e põe em outro sem mexer na lista original", () => {
    const list = ["a", "b", "c", "d"];
    expect(moveItem(list, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(list, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(list).toEqual(["a", "b", "c", "d"]);
  });

  test("a linha troca quando a beirada passa do meio da vizinha", () => {
    expect(dropIndex(rows, 0, 0)).toBe(0);
    expect(dropIndex(rows, 0, 58)).toBe(0);
    expect(dropIndex(rows, 0, 59)).toBe(1);
    expect(dropIndex(rows, 0, 137)).toBe(2);
    expect(dropIndex(rows, 0, 999)).toBe(3);
    expect(dropIndex(rows, 3, -48)).toBe(2);
    expect(dropIndex(rows, 3, -999)).toBe(0);
  });

  test("as outras abrem o espaço da que saiu, e ela assenta no lugar novo", () => {
    expect(rowShifts(rows, 0, 2)).toEqual([156, -48, -48, 0]);
    expect(rowShifts(rows, 3, 1)).toEqual([0, 68, 68, -156]);
    expect(rowShifts(rows, 1, 1)).toEqual([0, 0, 0, 0]);
  });

  test("setas, Home e End, sem passar das pontas", () => {
    expect(keyIndex("ArrowUp", 0, 4)).toBe(0);
    expect(keyIndex("ArrowUp", 2, 4)).toBe(1);
    expect(keyIndex("ArrowDown", 3, 4)).toBe(3);
    expect(keyIndex("Home", 3, 4)).toBe(0);
    expect(keyIndex("End", 0, 4)).toBe(3);
    expect(keyIndex("a", 1, 4)).toBeNull();
  });

  test("a página só rola perto das bordas, mais depressa quanto mais perto", () => {
    expect(autoScrollSpeed(300, 0, 600)).toBe(0);
    expect(autoScrollSpeed(590, 0, 600)).toBeGreaterThan(
      autoScrollSpeed(560, 0, 600),
    );
    expect(autoScrollSpeed(10, 0, 600)).toBeLessThan(0);
    expect(autoScrollSpeed(900, 0, 600)).toBe(autoScrollSpeed(600, 0, 600));
  });
});
