import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanEnv, main, parseCommand, saveTypes } from "./db.mjs";

const VALID_TYPES = "export type Database = { public: {} };\n";
const OLD_TYPES = "export type Database = { old: true };\n";

let root: string;
let typesFile: string;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "db-script-"));
  typesFile = path.join(root, "types", "database.ts");
  mkdirSync(path.dirname(typesFile));
  writeFileSync(typesFile, OLD_TYPES);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(root, { recursive: true, force: true });
});

/** Executor falso: nenhum teste abre a CLI de verdade. */
function fakeSpawn(...results: { status: number | null; stdout?: string }[]) {
  return vi.fn<(file: string, args: string[], options: { env?: NodeJS.ProcessEnv }) => {
    status: number | null;
    stdout: string;
  }>(() => {
    const result = results.shift() ?? { status: 0 };
    return { status: result.status, stdout: result.stdout ?? "" };
  });
}

/** Argumentos de cada chamada, sem o caminho do programa. */
const calledArgs = (spawn: ReturnType<typeof fakeSpawn>) => spawn.mock.calls.map(([, args]) => args.slice(1));

const addSqlTest = (name = "a.test.sql") => {
  mkdirSync(path.join(root, "supabase", "tests"), { recursive: true });
  writeFileSync(path.join(root, "supabase", "tests", name), "select 1;");
};

describe("cleanEnv", () => {
  it("tira toda SUPABASE_* herdada e desliga telemetria e avisos", () => {
    const env = cleanEnv({
      PATH: "x",
      SUPABASE_WORKDIR: "a",
      SUPABASE_STACK: "b",
      SUPABASE_PROJECT_ID: "c",
      SUPABASE_PROFILE: "d",
      supabase_cli_binary_override: "e",
    });

    expect(env).toEqual({
      PATH: "x",
      SUPABASE_PROJECT_ID: "delivery-restaurante",
      SUPABASE_PROFILE: "supabase",
      SUPABASE_TELEMETRY_DISABLED: "1",
      DO_NOT_TRACK: "1",
      SUPABASE_NO_UPDATE_NOTIFIER: "1",
    });
  });

  it("fixa o mesmo projeto do config.toml", () => {
    const config = readFileSync("supabase/config.toml", "utf8");

    expect(config).toContain(`project_id = "${cleanEnv({}).SUPABASE_PROJECT_ID}"`);
  });
});

describe("bucket das fotos", () => {
  // O `db:reset` grava o config.toml por cima da migration: no banco local, um valor
  // errado nela não apareceria. Só ela vai para a nuvem.
  it("é o mesmo na migration e no config.toml", () => {
    const config = readFileSync("supabase/config.toml", "utf8").split("[storage.buckets.cardapio]")[1];
    const migration = readFileSync("supabase/migrations/20261223160000_fotos.sql", "utf8");
    const [, isPublic, limit, types] = /'cardapio', 'cardapio', (\w+), (\d+), array\[(.+)\]/.exec(migration) ?? [];

    expect(config).toContain(`public = ${isPublic}\n`);
    expect(config).toContain(`file_size_limit = "${Number(limit) / 1024 / 1024}MiB"\n`);
    expect(config).toContain(`allowed_mime_types = [${types?.replaceAll("'", '"')}]\n`);
  });
});

describe("parseCommand", () => {
  it.each(["start", "stop", "reset", "test", "types"])("aceita %s", (command) => {
    expect(parseCommand([command])).toBe(command);
  });

  it.each([[[]], [["push"]], [["toString"]]])("recusa comando ausente ou desconhecido: %j", (argv) => {
    expect(() => parseCommand(argv)).toThrow(/Comando/);
  });

  it.each([
    [["reset", "--remote"]],
    [["stop", "--all"]],
    [["test", "x.sql"]],
  ])("recusa argumento extra: %j", (argv) => {
    expect(() => parseCommand(argv)).toThrow(/argumento extra/);
  });
});

describe("main", () => {
  it("não chama a CLI quando há argumento extra", () => {
    const spawn = fakeSpawn();

    expect(main(["reset", "--remote"], { root, spawn })).toBe(1);
    expect(spawn).not.toHaveBeenCalled();
  });

  it.each([
    ["start", ["start"]],
    ["stop", ["stop"]],
    ["reset", ["db", "reset", "--yes"]],
  ])("%s chama a CLI pelo Node, presa a este projeto", (command, expected) => {
    const spawn = fakeSpawn();

    expect(main([command], { root, spawn })).toBe(0);
    expect(spawn.mock.calls[0][0]).toBe(process.execPath);
    expect(spawn.mock.calls[0][1][0]).toMatch(/supabase\.js$/);
    expect(calledArgs(spawn)).toEqual([[...expected, "--workdir", root, "--agent", "no"]]);
    expect(spawn.mock.calls[0][2].env?.DO_NOT_TRACK).toBe("1");
  });

  it("repassa o código de erro da CLI", () => {
    expect(main(["start"], { root, spawn: fakeSpawn({ status: 3 }) })).toBe(3);
  });

  it("trata processo morto por sinal como erro", () => {
    expect(main(["start"], { root, spawn: fakeSpawn({ status: null }) })).toBe(1);
  });

  it.each([
    [1, 0],
    [0, 1],
  ])("test roda pgTAP e vitest e falha se um falhar (%i, %i)", (pgtap, vitest) => {
    addSqlTest();
    const spawn = fakeSpawn({ status: pgtap }, { status: vitest });

    expect(main(["test"], { root, spawn })).toBe(1);
    expect(spawn.mock.calls).toHaveLength(2);
    expect(calledArgs(spawn)[0].slice(0, 2)).toEqual(["test", "db"]);
    expect(calledArgs(spawn)[1]).toEqual(["run", "--config", "vitest.db.config.mts"]);
  });

  it("test não pula um .sql fora do padrão de nome", () => {
    addSqlTest("001_rls.sql");
    const spawn = fakeSpawn();

    main(["test"], { root, spawn });

    expect(calledArgs(spawn)[0].slice(0, 2)).toEqual(["test", "db"]);
  });

  it("test pula o pgTAP, avisando, só quando não há arquivo .sql", () => {
    const spawn = fakeSpawn();

    expect(main(["test"], { root, spawn })).toBe(0);
    expect(calledArgs(spawn)).toEqual([["run", "--config", "vitest.db.config.mts"]]);
    expect(console.warn).toHaveBeenCalled();
  });

  it("types grava a saída da CLI em types/database.ts", () => {
    const spawn = fakeSpawn({ status: 0, stdout: VALID_TYPES });

    expect(main(["types"], { root, spawn })).toBe(0);
    expect(calledArgs(spawn)[0].slice(0, 6)).toEqual(["gen", "types", "--lang", "typescript", "--schema", "public"]);
    expect(readFileSync(typesFile, "utf8")).toBe(VALID_TYPES);
  });

  it("types sai com erro e mantém o arquivo quando a CLI falha", () => {
    const spawn = fakeSpawn({ status: 2, stdout: VALID_TYPES });

    expect(main(["types"], { root, spawn })).toBe(2);
    expect(readFileSync(typesFile, "utf8")).toBe(OLD_TYPES);
  });
});

describe("saveTypes", () => {
  const leftovers = () => readdirSync(path.dirname(typesFile));

  it.each([
    ["código de erro", { status: 1, stdout: VALID_TYPES }],
    ["saída vazia", { status: 0, stdout: "" }],
    ["saída sem o tipo Database", { status: 0, stdout: "Connecting...\n" }],
  ])("não toca no arquivo com %s", (_, result) => {
    expect(() => saveTypes(result, typesFile)).toThrow();
    expect(readFileSync(typesFile, "utf8")).toBe(OLD_TYPES);
    expect(leftovers()).toEqual(["database.ts"]);
  });

  it("troca o arquivo sem deixar temporário", () => {
    saveTypes({ status: 0, stdout: VALID_TYPES }, typesFile);

    expect(readFileSync(typesFile, "utf8")).toBe(VALID_TYPES);
    expect(leftovers()).toEqual(["database.ts"]);
  });

  it("apaga o temporário se a troca falhar", () => {
    // Um diretório no lugar do arquivo faz o rename falhar de verdade.
    rmSync(typesFile);
    mkdirSync(path.join(typesFile, "x"), { recursive: true });

    expect(() => saveTypes({ status: 0, stdout: VALID_TYPES }, typesFile)).toThrow();
    expect(leftovers()).toEqual(["database.ts"]);
    expect(existsSync(path.join(typesFile, "x"))).toBe(true);
  });
});
