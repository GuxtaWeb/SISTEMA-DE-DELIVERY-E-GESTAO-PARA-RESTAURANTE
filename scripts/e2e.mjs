// Testes de ponta a ponta (`npm run e2e`): prepara o banco local, faz um build à parte,
// abre a loja na porta 3280, roda o Playwright e deixa tudo como estava.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { cleanEnv, readStatus } from "./db.mjs";
import { isLocal, sql } from "./local-db.cjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NEXT_CLI = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const PLAYWRIGHT_CLI = path.join(ROOT, "node_modules", "@playwright", "test", "cli.js");
const CLOCK = path.join(ROOT, "tests", "e2e", "server-clock.cjs");
const COOKIES = path.join(ROOT, "tests", "e2e", "server-cookies.cjs");
const PORT = 3280;
const BASE_URL = `http://localhost:${PORT}`;
// Dentro de `.next`, já fora do git, do ESLint e do vitest.
const DIST_DIR = ".next/ponta";
const WORK_DIR = path.join(ROOT, ".next", "ponta-apoio");
const BACKUP = path.join(WORK_DIR, "configuracoes.json");
const SHIFT = path.join(WORK_DIR, "relogio.txt");
/** Só existe se o último build deu certo: o Next deixa o `BUILD_ID` mesmo quando falha. */
const BUILT = path.join(WORK_DIR, "build-pronto.txt");
const SERVER_LOG = path.join(WORK_DIR, "servidor.log");
/** O Next os reescreve quando o `distDir` muda. */
const TOUCHED_BY_NEXT = ["tsconfig.json", "next-env.d.ts"];
/** O que os testes mudam em `restaurant_settings`. */
const CHANGED = [
  "name", "phone", "operation_mode", "accepts_pickup", "payments",
  "pix_key", "pix_key_type", "pix_name", "pix_city",
];

/**
 * Separa o que é deste comando do que segue para o Playwright.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  const own = ["--mesmo-build", "--uma-hora"];
  return {
    keepBuild: argv.includes("--mesmo-build"),
    isLong: argv.includes("--uma-hora"),
    rest: argv.filter((arg) => !own.includes(arg)),
  };
}

/** @param {string} text */
const hideKeys = (text) => text.replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, "[chave]");

/**
 * Com pouca memória, o Windows guarda no disco o banco parado, que demora a voltar: o
 * build e as páginas desistiriam antes. Lê até ele responder rápido.
 * @param {string} url
 * @param {string} key
 * @returns {Promise<() => void>} mantém o banco acordado até ser chamada
 */
async function warmUp(url, key) {
  const photos = sql(`select o.bucket_id || '/' || o.name from storage.objects o
    join storage.buckets b on b.id = o.bucket_id where b.public order by o.name limit 8;`)
    .split("\n")
    .filter(Boolean)
    .map((file) => `/storage/v1/object/public/${encodeURI(file)}`);
  // Várias de uma vez, como o build lê: cada conexão do banco precisa acordar.
  const paths = [...Array(8).fill("/rest/v1/restaurant_settings?select=id"), ...photos];
  /** @param {string} target */
  const read = async (target) => {
    try {
      const response = await fetch(url + target, {
        headers: { apikey: key },
        signal: AbortSignal.timeout(20_000),
      });
      await response.arrayBuffer();
      return response.ok;
    } catch {
      return false;
    }
  };

  const limit = Date.now() + 180_000;
  let quickRounds = 0;
  while (quickRounds < 10) {
    if (Date.now() > limit) throw new Error("O banco local está lento demais. Feche programas pesados e tente de novo.");
    const start = Date.now();
    const answers = await Promise.all(paths.map(read));
    quickRounds = answers.every(Boolean) && Date.now() - start < 1500 ? quickRounds + 1 : 0;
  }

  let isAwake = true;
  void (async () => {
    while (isAwake) {
      await Promise.all(paths.map(read));
      await wait(1000);
    }
  })();
  return () => {
    isAwake = false;
  };
}

/** Volta as configurações guardadas e apaga o que um teste interrompido deixou. */
function restoreDatabase() {
  if (existsSync(BACKUP)) {
    const saved = readFileSync(BACKUP, "utf8").replaceAll("'", "''");
    const columns = CHANGED.join(", ");
    sql(`update public.restaurant_settings set (${columns}) =
      (select ${columns} from json_populate_record(null::public.restaurant_settings, '${saved}'::json -> 'settings'));
      update public.delivery_zones z set is_active = s.is_active
      from json_populate_recordset(null::public.delivery_zones, '${saved}'::json -> 'zones') s where s.id = z.id;`);
    rmSync(BACKUP);
  }
  // Os testes dão este começo de nome a tudo o que criam.
  sql(`delete from public.orders where customer_name like 'Ponta a ponta %';
    delete from public.customers where name like 'Ponta a ponta %';
    delete from public.products where name like 'Ponta a ponta %';
    delete from auth.users where email like 'ponta-%@example.com';`);
}

function prepareDatabase() {
  restoreDatabase();
  writeFileSync(BACKUP, sql(`select json_build_object(
    'settings', (select row_to_json(s) from public.restaurant_settings s),
    'zones', (select coalesce(json_agg(z), '[]') from public.delivery_zones z));`));
  // Aberta a qualquer hora, com uma chave Pix que não existe. Sem nome e telefone, o
  // painel não deixa abrir a loja.
  sql(`update public.restaurant_settings set operation_mode = 'open', accepts_pickup = true,
    name = 'Restaurante de Teste', phone = '11900000000', payments = '{pix,cash,card}', pix_key = '${randomUUID()}', pix_key_type = 'random',
    pix_name = 'Restaurante de Teste', pix_city = 'Cidade Teste';`);
}

/** @param {NodeJS.ProcessEnv} env */
async function build(env) {
  const originals = TOUCHED_BY_NEXT.map((name) => {
    const file = path.join(ROOT, name);
    return { file, content: existsSync(file) ? readFileSync(file) : null };
  });
  try {
    const next = spawn(process.execPath, [NEXT_CLI, "build"], { cwd: ROOT, env });
    let output = "";
    for (const stream of [next.stdout, next.stderr]) {
      stream.setEncoding("utf8").on("data", (text) => (output += text));
    }
    const code = await new Promise((resolve) => next.once("close", resolve));
    if (code !== 0) throw new Error(`O build falhou.\n${hideKeys(output)}`);
  } finally {
    for (const { file, content } of originals) {
      if (content === null) rmSync(file, { force: true });
      else writeFileSync(file, content);
    }
  }
}

/** Sem isto, os testes falariam com o servidor de outra pessoa. */
async function checkPort() {
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", () => reject(new Error(`A porta ${PORT} está ocupada. Feche o programa que a usa e tente de novo.`)));
    probe.listen(PORT, () => probe.close(resolve));
  });
}

/** @param {import("node:child_process").ChildProcess} server */
async function waitForServer(server) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) break;
    const response = await fetch(`${BASE_URL}/admin/login`).catch(() => null);
    if (response?.ok) return;
    await wait(500);
  }
  throw new Error(`A loja não abriu.\n${hideKeys(readFileSync(SERVER_LOG, "utf8")).slice(-3000)}`);
}

/**
 * @param {string[]} argv
 * @returns {Promise<number>} código de saída
 */
async function main(argv) {
  const { keepBuild, isLong, rest } = parseArgs(argv);
  const dist = path.join(ROOT, DIST_DIR);
  /** @type {import("node:child_process").ChildProcess | undefined} */
  let server;
  /** @type {(() => void) | undefined} */
  let letSleep;
  let isPrepared = false;

  try {
    const { url, publishableKey, secretKey } = readStatus();
    if (!isLocal(url)) throw new Error("O endereço do banco não é deste computador. Nada foi feito.");
    await checkPort();
    mkdirSync(WORK_DIR, { recursive: true });
    writeFileSync(SHIFT, "0");

    const env = {
      ...cleanEnv(process.env),
      NEXT_PUBLIC_SUPABASE_URL: url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
      SUPABASE_SECRET_KEY: secretKey,
      NEXT_PUBLIC_SITE_URL: BASE_URL,
      BUILD_DIST_DIR: DIST_DIR,
      NEXT_TELEMETRY_DISABLED: "1",
      E2E_CLOCK_FILE: SHIFT,
    };

    // Antes do build: ele guarda as configurações da loja nas páginas prontas.
    letSleep = await warmUp(url, publishableKey);
    isPrepared = true;
    prepareDatabase();
    if (!keepBuild || !existsSync(BUILT)) {
      console.log("Fazendo o build da loja para os testes (alguns minutos)...");
      rmSync(BUILT, { force: true });
      await build(env);
      writeFileSync(BUILT, "");
    }

    const log = openSync(SERVER_LOG, "w");
    server = spawn(process.execPath, ["--require", CLOCK, "--require", COOKIES, NEXT_CLI, "start", "--port", String(PORT)], {
      cwd: ROOT,
      env,
      stdio: ["ignore", log, log],
    });
    closeSync(log);
    await waitForServer(server);
    letSleep();

    const tests = spawn(process.execPath, [PLAYWRIGHT_CLI, "test", ...rest], {
      cwd: ROOT,
      env: {
        ...cleanEnv(process.env),
        E2E_BASE_URL: BASE_URL,
        E2E_CLOCK_FILE: SHIFT,
        E2E_DB_URL: url,
        E2E_DB_PUBLISHABLE_KEY: publishableKey,
        E2E_DB_SECRET_KEY: secretKey,
        ...(isLong && { E2E_ONE_HOUR: "1" }),
      },
      stdio: "inherit",
    });
    return await new Promise((resolve) => tests.once("exit", (code) => resolve(code ?? 1)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return 1;
  } finally {
    letSleep?.();
    if (server && server.exitCode === null) {
      const stopped = new Promise((resolve) => server?.once("exit", resolve));
      server.kill();
      await stopped;
    }
    if (isPrepared) restoreDatabase();
    if (!keepBuild) {
      rmSync(dist, { recursive: true, force: true, maxRetries: 5 });
      rmSync(WORK_DIR, { recursive: true, force: true, maxRetries: 5 });
    }
  }
}

// Só executa quando chamado direto; importado pelos testes, não faz nada.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Ctrl+C derruba os testes; este processo segue para limpar e restaurar.
  process.on("SIGINT", () => {});
  process.exitCode = await main(process.argv.slice(2));
}
