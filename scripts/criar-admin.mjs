// Cria a conta de administrador, ou troca a senha dela (`npm run criar-admin`).
// Quem roda é a pessoa dona do restaurante: mensagens curtas e sem jargão.
// Nada daqui imprime a chave, a senha ou a mensagem crua de um erro.
import { existsSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/** @typedef {import("../types/database").Database} Database */
/** @typedef {import("@supabase/supabase-js").SupabaseClient<Database>} Client */
/** @typedef {NodeJS.ReadableStream & { isTTY?: boolean }} Input */
/** @typedef {NodeJS.WritableStream & { isTTY?: boolean }} Output */
/** @typedef {(question: string, options?: { hidden?: boolean }) => Promise<string>} Ask */

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];
const ATTEMPTS = 3;
const MIN_PASSWORD = 8; // o mesmo de supabase/config.toml
const MAX_PASSWORD_BYTES = 72; // o bcrypt ignora o que passar disso
const PAGE_SIZE = 1000;

/** Fim esperado, com a mensagem pronta para a tela. */
class Stop extends Error {
  /** @param {string} message @param {number} [code] */
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}

/**
 * Uma pergunta no terminal. Escondida, nada do que se digita volta à tela.
 * Ctrl+C e Ctrl+D cancelam, e o terminal volta ao normal.
 * @param {Input} input
 * @param {Output} output
 * @returns {Ask}
 */
function prompter(input, output) {
  return (question, { hidden = false } = {}) =>
    new Promise((resolve, reject) => {
      if (hidden) output.write(question);
      const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
      // Sem histórico: a seta para cima não traz de volta uma senha.
      const reader = createInterface({ input, output: hidden ? silent : output, terminal: true, historySize: 0 });
      let done = false;

      /** @param {() => void} settle */
      const finish = (settle) => {
        if (done) return;
        done = true;
        input.off("keypress", onKey);
        reader.close();
        if (hidden) output.write("\n");
        settle();
      };
      /** @param {number} code */
      const cancel = (code) =>
        finish(() => {
          output.write("\n");
          reject(new Stop("Cancelado. Nada foi feito.", code));
        });
      // Com texto digitado, o readline não fecha no Ctrl+D; aqui ele também cancela.
      /** @param {string} _text @param {{ ctrl?: boolean, name?: string } | undefined} key */
      const onKey = (_text, key) => {
        if (key?.ctrl && key.name === "d") cancel(1);
      };

      input.on("keypress", onKey);
      reader.on("SIGINT", () => cancel(130));
      reader.on("close", () => cancel(1));
      reader.question(hidden ? "" : question, (answer) => finish(() => resolve(answer)));
    });
}

/** @param {Record<string, string | undefined>} env */
function readSettings(env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = env.SUPABASE_SECRET_KEY?.trim() ?? "";
  const missing = [!url && "NEXT_PUBLIC_SUPABASE_URL", !key && "SUPABASE_SECRET_KEY"].filter(Boolean);
  if (missing.length > 0) {
    throw new Stop(`Falta preencher ${missing.join(" e ")} no arquivo .env.local, na pasta do projeto.`);
  }

  const address = URL.canParse(url) ? new URL(url) : null;
  if (!address || !["http:", "https:"].includes(address.protocol)) {
    throw new Stop("NEXT_PUBLIC_SUPABASE_URL não é um endereço válido. Confira o arquivo .env.local.");
  }
  const local = LOCAL_HOSTS.includes(address.hostname);
  if (!local && address.protocol !== "https:") {
    throw new Stop("O endereço do banco na internet precisa começar com https://. Confira o arquivo .env.local.");
  }

  if (key.startsWith("sb_publishable_")) {
    throw new Stop(
      "SUPABASE_SECRET_KEY está com a chave publicável. Use a chave secreta, que começa com sb_secret_.",
    );
  }
  // Também impede que um caractere estranho faça o fetch devolver a chave num erro.
  if (!/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Stop("SUPABASE_SECRET_KEY não parece certa: ela começa com sb_secret_ e não tem espaços.");
  }
  return { url, key, local, host: address.host };
}

/**
 * Traduz um erro sem repetir o texto dele, que poderia trazer a chave ou a senha.
 * @param {unknown} error
 * @param {number} [status] o postgrest devolve o status fora do erro
 */
function explain(error, status) {
  const details = /** @type {{ code?: unknown, status?: unknown }} */ (error ?? {});
  const code = typeof details.code === "string" && /^\w{1,40}$/.test(details.code) ? details.code : "";
  const http = typeof details.status === "number" ? details.status : status;

  if (http === 0) return "Não consegui falar com o banco. Confira a internet e o endereço (no local: npm run db:start).";
  if (code === "PGRST205" || code === "42P01") return "O banco ainda não foi preparado: falta a tabela de perfis.";
  if (code === "42501") return "O banco recusou o acesso à tabela de perfis. Ele precisa ser preparado de novo.";
  if (code === "validation_failed") return "O banco não aceitou os dados. Confira o e-mail e rode o comando de novo.";
  if (code === "weak_password") return "O banco recusou a senha por ser fraca. Escolha outra, mais longa.";
  if (code === "email_exists") return "Essa conta acabou de ser criada. Rode o comando de novo.";
  if (http === 401 || http === 403) {
    return "A chave secreta não foi aceita. Confira SUPABASE_SECRET_KEY e o endereço no .env.local.";
  }
  if (http && http >= 500) return `O banco está fora do ar ou com problema (status ${http}). Tente daqui a pouco.`;
  return `Algo deu errado (código ${code || "desconhecido"}, status ${http ?? "desconhecido"}).`;
}

/**
 * @template T
 * @param {PromiseLike<{ data: T, error: unknown, status?: number }>} request
 * @param {string} [consequence] o que já mudou, ou não, se falhar
 */
async function send(request, consequence = "Nada foi alterado.") {
  const { data, error, status } = await request;
  if (error) throw new Stop(`${explain(error, status)}\n${consequence}`);
  return data;
}

/** @param {Client} client @param {string} email */
async function findUser(client, email) {
  for (let page = 1; ; page += 1) {
    const { users } = await send(client.auth.admin.listUsers({ page, perPage: PAGE_SIZE }));
    if (users.length === 0) return undefined;
    const found = users.find((user) => user.email?.toLowerCase() === email);
    if (found) return found;
  }
}

/** @param {Ask} ask @param {Output} output */
async function askEmail(ask, output) {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    const email = (await ask("E-mail do administrador: ")).trim().toLowerCase();
    if (/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email)) return email;
    output.write("Esse e-mail não parece certo. Exemplo: nome@exemplo.com\n");
  }
  throw new Stop("Não deu certo em 3 tentativas. Nada foi alterado.");
}

/** @param {Ask} ask @param {Output} output */
async function askPassword(ask, output) {
  output.write("A senha não aparece enquanto você digita. É assim mesmo.\n");
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    const password = await ask(`Senha (pelo menos ${MIN_PASSWORD} caracteres): `, { hidden: true });
    if ([...password].length < MIN_PASSWORD) {
      output.write(`Senha curta: use pelo menos ${MIN_PASSWORD} caracteres.\n`);
    } else if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
      output.write("Senha longa demais: use menos caracteres (acentos contam em dobro).\n");
    } else if ((await ask("Digite a senha de novo: ", { hidden: true })) !== password) {
      output.write("As duas senhas não são iguais.\n");
    } else {
      return password;
    }
  }
  throw new Stop("Não deu certo em 3 tentativas. Nada foi alterado.");
}

/**
 * @param {string[]} argv argumentos depois do nome do script
 * @param {{
 *   env?: Record<string, string | undefined>,
 *   input?: Input,
 *   output?: Output,
 *   createClient?: typeof createSupabaseClient,
 * }} [options] trocados nos testes
 * @returns {Promise<number>} código de saída
 */
export async function main(argv, options = {}) {
  const { env = process.env, input = process.stdin, output = process.stdout } = options;
  const { createClient = createSupabaseClient } = options;
  /** @param {string} line */
  const say = (line) => output.write(`${line}\n`);

  try {
    // Sem repetir o que veio: pode ser a senha.
    if (argv.length > 0) {
      throw new Stop(
        "Este comando não aceita nada escrito depois dele. Rode só: npm run criar-admin\nSe você escreveu a senha, escolha outra: ela ficou no histórico do terminal.",
      );
    }
    if (!input.isTTY || !output.isTTY) {
      throw new Stop(
        "Preciso de um terminal para pedir a senha sem mostrá-la. Abra o PowerShell na pasta do projeto e rode: npm run criar-admin",
      );
    }

    const { url, key, local, host } = readSettings(env);
    const ask = prompter(input, output);
    /** @param {string} question */
    const confirm = async (question) => {
      const answer = await ask(`${question} Digite sim para continuar: `);
      if (answer.trim().toLowerCase() !== "sim") throw new Stop("Cancelado. Nada foi feito.");
    };

    if (local) {
      say(`Banco: local, neste computador (${host}).`);
    } else {
      say(`Banco: o DE VERDADE, na internet (${host}).`);
      await confirm("Você vai mexer nele.");
    }

    const email = await askEmail(ask, output);
    /** @type {Client} */
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

    // Procura antes da senha: problema de conexão, chave ou tabela aparece já.
    const user = await findUser(client, email);
    const profiles = client.from("profiles").select("role");
    const profile = await send(user ? profiles.eq("id", user.id).maybeSingle() : profiles.limit(1).maybeSingle());
    const isAdmin = Boolean(user) && profile?.role === "admin";

    if (!user) {
      say(`Vou criar a conta de administrador ${email}.`);
    } else if (isAdmin) {
      say(`${email} já é administrador. Vou só trocar a senha.`);
    } else {
      say(`Já existe uma conta ${email}, mas ela não é de administrador.`);
      await confirm("Posso trocar a senha e torná-la administradora.");
    }

    const password = await askPassword(ask, output);
    /** @param {string} id @param {string} consequence */
    const promote = (id, consequence) =>
      send(client.from("profiles").upsert({ id, role: "admin" }), consequence);

    if (!user) {
      const created = await send(client.auth.admin.createUser({ email, password, email_confirm: true }));
      // `created.user` existe quando não há erro.
      await promote(
        /** @type {{ id: string }} */ (created.user).id,
        "A conta foi criada, mas ainda não é administradora. Rode o comando de novo.",
      );
      say(`Pronto: conta criada. ${email} é administrador.`);
    } else {
      // A senha primeiro: a conta só ganha o papel já com a senha escolhida agora.
      await send(client.auth.admin.updateUserById(user.id, { password, email_confirm: true }));
      if (!isAdmin) {
        await promote(user.id, "A senha foi trocada, mas a conta ainda não é administradora. Rode o comando de novo.");
      }
      say(isAdmin ? "Pronto: senha trocada." : `Pronto: senha trocada. ${email} agora é administrador.`);
    }
    return 0;
  } catch (error) {
    say(error instanceof Stop ? error.message : `${explain(error)}\nRode o comando de novo.`);
    return error instanceof Stop ? error.code : 1;
  }
}

// Só executa quando chamado direto; importado pelos testes, não faz nada.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Aqui, e não por opção do Node, que sem o arquivo escreve um aviso em inglês.
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  process.exitCode = await main(process.argv.slice(2));
}
