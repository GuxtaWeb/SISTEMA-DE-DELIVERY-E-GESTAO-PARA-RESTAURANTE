// Prova que a chave secreta não vai ao navegador (`npm run check:bundle`): faz o
// build com um marcador no lugar dela e procura o marcador em tudo o que saiu.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanEnv, readStatus } from "./db.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NEXT_CLI = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
// Dentro de `.next`, já fora do git, do ESLint e do vitest.
const DIST_DIR = ".next/prova";
/** O Next os reescreve quando o `distDir` muda. */
const TOUCHED_BY_NEXT = ["tsconfig.json", "next-env.d.ts"];

/** O que a varredura tem de encontrar; sem isso, não achar o marcador não prova nada. */
const EXPECTED = {
  ".js em static": (/** @type {string} */ file) => file.startsWith("static/") && file.endsWith(".js"),
  ".html": (/** @type {string} */ file) => file.endsWith(".html"),
  ".rsc": (/** @type {string} */ file) => file.endsWith(".rsc"),
};

/**
 * Lê todos os arquivos do build, menos `cache/`, atrás dos bytes do marcador.
 * @param {string} directory
 * @param {string} marker
 * @returns {{ files: string[], leaks: string[] }} caminhos relativos, com `/`
 */
export function scanBuild(directory, marker) {
  const files = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
    .filter((file) => !file.startsWith("cache/"));

  const missing = Object.entries(EXPECTED).filter(([, matches]) => !files.some(matches));
  if (missing.length > 0) {
    throw new Error(`A varredura não achou nenhum arquivo ${missing.map(([name]) => name).join(", nem ")}.`);
  }

  const leaks = files.filter((file) => readFileSync(path.join(directory, file)).includes(marker));
  return { files, leaks };
}

/**
 * Autoteste: planta o marcador num arquivo de cada tipo e exige que a busca acuse os três.
 * @param {string} directory
 * @param {string} marker
 * @param {string[]} files
 */
export function selfTest(directory, marker, files) {
  const planted = Object.values(EXPECTED).map((matches) => /** @type {string} */ (files.find(matches)));
  for (const file of planted) appendFileSync(path.join(directory, file), marker);
  const { leaks } = scanBuild(directory, marker);
  const unseen = planted.filter((file) => !leaks.includes(file));
  if (unseen.length > 0) throw new Error(`A busca não acusou o marcador plantado em ${unseen.join(", ")}.`);
}

/**
 * @param {{ url: string, publishableKey: string }} database
 * @param {string} secretKey o marcador
 */
function build({ url, publishableKey }, secretKey) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [NEXT_CLI, "build"], {
    cwd: ROOT,
    env: {
      ...cleanEnv(process.env),
      NEXT_PUBLIC_SUPABASE_URL: url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
      SUPABASE_SECRET_KEY: secretKey,
      BUILD_DIST_DIR: DIST_DIR,
      NEXT_TELEMETRY_DISABLED: "1",
    },
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (status !== 0) {
    const output = `${stdout}${stderr}`.replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, "[chave]");
    throw new Error(`O build falhou.\n${output}`);
  }
}

/** @returns {number} código de saída */
function main() {
  const dist = path.join(ROOT, DIST_DIR);
  const originals = TOUCHED_BY_NEXT.map((name) => {
    const file = path.join(ROOT, name);
    return { file, content: existsSync(file) ? readFileSync(file) : null };
  });
  const random = randomBytes(32).toString("hex");

  try {
    const database = readStatus();
    console.log("Fazendo o build com um marcador no lugar da chave secreta...");
    build(database, `sb_secret_${random}`);

    // Sem o formulário, o build não passou pela chave, e a busca não diria nada.
    const login = readFileSync(path.join(dist, "server", "app", "admin", "login.html"), "utf8");
    if (!login.includes("<form") || login.includes("A entrada não está ligada")) {
      throw new Error("O build não usou a chave: /admin/login saiu sem o formulário.");
    }

    const { files, leaks } = scanBuild(dist, random);
    if (leaks.length > 0) {
      console.error(`VAZOU: o marcador está em ${leaks.length} de ${files.length} arquivos do build:`);
      for (const file of leaks) console.error(`  ${file}`);
      return 1;
    }
    selfTest(dist, random, files);
    console.log(`${files.length} arquivos lidos: a chave secreta não está no build.`);
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return 1;
  } finally {
    for (const { file, content } of originals) {
      if (content === null) rmSync(file, { force: true });
      else writeFileSync(file, content);
    }
    rmSync(dist, { recursive: true, force: true, maxRetries: 5 });
  }
}

// Só executa quando chamado direto; importado pelos testes, não faz nada.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Ctrl+C derruba o build; este processo segue para limpar e restaurar.
  process.on("SIGINT", () => {});
  process.exitCode = main();
}
