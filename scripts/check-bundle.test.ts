import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scanBuild, selfTest } from "./check-bundle.mjs";

const MARKER = "marcador1234567890";

/** O mínimo de um build, um arquivo de cada tipo que a varredura exige. */
const BUILD = [
  "static/chunks/app.js",
  "server/app/index.html",
  "server/app/index.rsc",
];

let directory: string;

function write(file: string, content: string | Buffer) {
  const full = path.join(directory, file);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, content);
}

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), "check-bundle-"));
  for (const file of BUILD) write(file, "nada aqui");
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe("scanBuild", () => {
  it("passa limpo sem o marcador", () => {
    const { files, leaks } = scanBuild(directory, MARKER);

    expect(files.sort()).toEqual([...BUILD].sort());
    expect(leaks).toEqual([]);
  });

  it.each([
    ...BUILD,
    "static/chunks/app.js.map",
    "server/app/index.segments/_tree.segment.rsc",
    "server/app/icon.png.body",
    "server/app/index.meta",
    "server/chunks/ssr/servidor.js",
    "arquivo-sem-extensao",
  ])("acusa o marcador no meio de %s", (file) => {
    write(file, `antes ${MARKER} depois`);

    expect(scanBuild(directory, MARKER).leaks).toEqual([file]);
  });

  it("acusa o marcador dentro de um binário", () => {
    const bytes = [Buffer.from([0, 255, 254]), Buffer.from(MARKER), Buffer.from([0, 128])];
    write("static/media/foto.bin", Buffer.concat(bytes));

    expect(scanBuild(directory, MARKER).leaks).toEqual(["static/media/foto.bin"]);
  });

  it("ignora cache/", () => {
    write("cache/fetch/resposta", MARKER);

    const { files, leaks } = scanBuild(directory, MARKER);

    expect(files).toHaveLength(BUILD.length);
    expect(leaks).toEqual([]);
  });

  it.each(BUILD)("falha quando falta o tipo de %s", (file) => {
    rmSync(path.join(directory, file));

    expect(() => scanBuild(directory, MARKER)).toThrow("A varredura não achou");
  });

  it("falha com a pasta vazia", () => {
    for (const file of BUILD) rmSync(path.join(directory, file));

    expect(() => scanBuild(directory, MARKER)).toThrow("A varredura não achou");
  });
});

describe("selfTest", () => {
  it("planta o marcador nos três tipos e a busca acusa todos", () => {
    selfTest(directory, MARKER, scanBuild(directory, MARKER).files);

    expect(scanBuild(directory, MARKER).leaks.sort()).toEqual([...BUILD].sort());
  });
});
