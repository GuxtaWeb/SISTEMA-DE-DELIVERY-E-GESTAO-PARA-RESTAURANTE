// Comandos do Supabase local (`npm run db:*`), sempre presos a este projeto.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, renameSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** @typedef {"start" | "stop" | "reset" | "test" | "types"} Command */
/** @typedef {{ status: number | null, stdout?: string | null }} Result */
/** @typedef {(file: string, args: string[], options: import("node:child_process").SpawnSyncOptionsWithStringEncoding) => Result} Spawn */

/** @type {readonly Command[]} */
const COMMANDS = ["start", "stop", "reset", "test", "types"];
const PROJECT_ROOT = fileURLToPath(new URL("..", import.meta.url));
// Caminhos relativos a este arquivo: a CLI e o vitest instalados no projeto.
const SUPABASE_CLI = path.join(PROJECT_ROOT, "node_modules", "supabase", "dist", "supabase.js");
const VITEST_CLI = path.join(PROJECT_ROOT, "node_modules", "vitest", "vitest.mjs");

// Atenção: a CLI publica as portas (54321 e 54322) em todas as interfaces, e não há
// como prendê-las a 127.0.0.1 no Docker Desktop: SUPABASE_LOCAL_LISTEN_ADDRESS é
// recusada e a opção de rede `host_binding_ipv4` é ignorada. Fora de casa, `db:stop`.

/**
 * Ambiente sem nenhuma SUPABASE_* herdada, que poderia trocar o alvo do comando.
 * A CLI também lê os `.env*` do projeto; o que está fixado aqui vence esses arquivos.
 * @param {Record<string, string | undefined>} env
 * @returns {NodeJS.ProcessEnv}
 */
export function cleanEnv(env) {
  const kept = Object.entries(env).filter(([name]) => !/^SUPABASE_/i.test(name));
  return /** @type {NodeJS.ProcessEnv} */ ({
    ...Object.fromEntries(kept),
    SUPABASE_PROJECT_ID: "delivery-restaurante",
    SUPABASE_PROFILE: "supabase",
    SUPABASE_TELEMETRY_DISABLED: "1",
    DO_NOT_TRACK: "1",
    SUPABASE_NO_UPDATE_NOTIFIER: "1",
  });
}

/**
 * Endereço e chaves do banco local. Nada daqui repete a saída da CLI, que traz as chaves.
 * @returns {{ url: string, publishableKey: string, secretKey: string }}
 */
export function readStatus() {
  const { status, stdout } = spawnSync(
    process.execPath,
    [SUPABASE_CLI, "status", "--output", "json", "--workdir", PROJECT_ROOT, "--agent", "no"],
    { cwd: PROJECT_ROOT, env: cleanEnv(process.env), encoding: "utf8" },
  );
  try {
    const found = status === 0 ? JSON.parse(stdout) : {};
    const { API_URL, PUBLISHABLE_KEY, SECRET_KEY } = found;
    if (API_URL && PUBLISHABLE_KEY && SECRET_KEY) {
      return { url: String(API_URL), publishableKey: String(PUBLISHABLE_KEY), secretKey: String(SECRET_KEY) };
    }
  } catch {
    // O erro do JSON repetiria a saída.
  }
  throw new Error("Não achei o banco local: ligue o banco com npm run db:start.");
}

/**
 * @param {string[]} argv argumentos depois do nome do script
 * @returns {Command}
 */
export function parseCommand(argv) {
  const [name, ...extra] = argv;
  const command = COMMANDS.find((known) => known === name);
  if (!command) throw new Error(`Comando desconhecido ou ausente. Use um destes: ${COMMANDS.join(", ")}.`);
  if (extra.length > 0) {
    throw new Error(`"${command}" não aceita argumento extra (${extra.join(" ")}): só atua no banco local.`);
  }
  return command;
}

/**
 * Só troca o arquivo de tipos se a geração deu certo, e de uma vez (rename).
 * @param {Result} result
 * @param {string} file
 */
export function saveTypes({ status, stdout }, file) {
  if (status !== 0) throw new Error(`A geração dos tipos falhou; ${file} não foi alterado.`);
  if (!stdout?.includes("export type Database")) {
    throw new Error(`A CLI não devolveu o tipo Database; ${file} não foi alterado.`);
  }
  mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, stdout);
    renameSync(temporary, file);
  } finally {
    rmSync(temporary, { force: true });
  }
}

/** @param {string} root */
function hasSqlTests(root) {
  const directory = path.join(root, "supabase", "tests");
  if (!existsSync(directory)) return false;
  return readdirSync(directory, { recursive: true, encoding: "utf8" }).some((name) => name.endsWith(".sql"));
}

/**
 * @param {string[]} argv
 * @param {{ root?: string, spawn?: Spawn }} [options] trocados nos testes
 * @returns {number} código de saída
 */
export function main(argv, { root = PROJECT_ROOT, spawn = spawnSync } = {}) {
  const env = cleanEnv(process.env);

  /** @param {string} file @param {string[]} args @param {boolean} [capture] */
  const run = (file, args, capture = false) =>
    spawn(file, args, {
      cwd: root,
      env,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    });

  /** @param {string[]} args @param {boolean} [capture] */
  const supabase = (args, capture) =>
    // `--agent no`: a mesma saída, rodado por uma pessoa ou por um agente.
    run(process.execPath, [SUPABASE_CLI, ...args, "--workdir", root, "--agent", "no"], capture);

  /** @param {Result} result */
  const code = (result) => result.status ?? 1;

  try {
    const command = parseCommand(argv);

    switch (command) {
      case "start":
      case "stop":
        return code(supabase([command]));
      case "reset":
        // `--yes`: o bucket das fotos já existe quando a CLI vai enviá-las, e ela perguntaria.
        return code(supabase(["db", "reset", "--yes"]));
      case "test": {
        let pgtap = 0;
        // Sem nenhum arquivo, a CLI termina com erro; isso não é falha de teste.
        if (hasSqlTests(root)) pgtap = code(supabase(["test", "db"]));
        else console.warn("Aviso: não há nenhum .sql em supabase/tests; pgTAP pulado.");
        // Os dois rodam sempre, para uma falha não esconder a outra.
        const vitest = code(run(process.execPath, [VITEST_CLI, "run", "--config", "vitest.db.config.mts"]));
        return pgtap || vitest;
      }
      case "types": {
        const result = supabase(["gen", "types", "--lang", "typescript", "--schema", "public"], true);
        if (result.status !== 0) console.error("A geração dos tipos falhou; types/database.ts não foi alterado.");
        else saveTypes(result, path.join(root, "types", "database.ts"));
        return code(result);
      }
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return 1;
  }
}

// Só executa quando chamado direto; importado pelos testes, não faz nada.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
