import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough, Writable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { main } from "./criar-admin.mjs";

const KEY = "sb_secret_Chave-de_teste123";
const PASSWORD = "Segredo ção 42!";
const EMAIL = "dona@example.com";
const LOCAL = { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_SECRET_KEY: KEY };
const REMOTE = { NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co", SUPABASE_SECRET_KEY: KEY };
const ENTER = "\r";
const CTRL_C = "\x03";
const CTRL_D = "\x04";
const BACKSPACE = "\x7f";
/** O caminho feliz de uma conta nova no banco local. */
const HAPPY = [EMAIL + ENTER, PASSWORD + ENTER, PASSWORD + ENTER];

type FakeError = { message: string; status?: number; code?: string; name?: string };
type Step = "listUsers" | "selectProfile" | "createUser" | "updateUser" | "upsert";
type User = { id: string; email: string };
type Backend = {
  users?: User[];
  roles?: Record<string, string>;
  fail?: Partial<Record<Step, FakeError>>;
  crash?: Step;
};

/** Banco falso: guarda em `calls` tudo o que o script pediu, na ordem. */
function fakeBackend({ users = [], roles = {}, fail = {}, crash }: Backend = {}) {
  const calls: [Step, unknown?][] = [];
  const answer = <T>(step: Step, argument: unknown, data: T) => {
    calls.push([step, argument]);
    if (crash === step) throw new Error(`estourou ${KEY} ${PASSWORD}`);
    const failure = fail[step];
    return Promise.resolve({ data, error: failure ?? null, status: failure?.status ?? 200 });
  };
  const client = {
    auth: {
      admin: {
        listUsers: ({ page, perPage }: { page: number; perPage: number }) =>
          answer("listUsers", page, { users: users.slice((page - 1) * perPage, page * perPage) }),
        createUser: (attributes: object) => answer("createUser", attributes, { user: { id: "novo" } }),
        updateUserById: (id: string, attributes: object) => answer("updateUser", { id, ...attributes }, {}),
      },
    },
    from: (table: string) => {
      expect(table).toBe("profiles");
      let id: string | undefined;
      const query = {
        select: () => query,
        eq: (_column: string, value: string) => ((id = value), query),
        limit: () => query,
        maybeSingle: () => answer("selectProfile", id, id && roles[id] ? { role: roles[id] } : null),
        upsert: (row: object) => answer("upsert", row, null),
      };
      return query;
    },
  };
  return { calls, create: vi.fn(() => client), steps: () => calls.map(([step]) => step) };
}

/** Terminal falso: cada vez que o script abre uma pergunta, digita a próxima resposta. */
function fakeTerminal(answers: string[]) {
  let screen = "";
  let raw = false;
  const input = Object.assign(new PassThrough(), {
    isTTY: true,
    setRawMode(mode: boolean) {
      raw = mode;
      if (mode) setImmediate(() => input.write(answers.shift() ?? CTRL_D));
    },
  });
  const output = Object.assign(
    new Writable({
      write(chunk, _encoding, done) {
        screen += chunk;
        done();
      },
    }),
    { isTTY: true },
  );
  return { input, output, screen: () => screen, isRaw: () => raw };
}

beforeEach(() => {
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation(() => {});
  }
});

afterEach(() => vi.restoreAllMocks());

async function run(
  answers: string[] = HAPPY,
  {
    env = LOCAL as Record<string, string | undefined>,
    backend = fakeBackend(),
    argv = [] as string[],
    tty = { input: true, output: true },
  } = {},
) {
  const terminal = fakeTerminal([...answers]);
  terminal.input.isTTY = tty.input;
  terminal.output.isTTY = tty.output;
  const code = await main(argv, {
    env,
    input: terminal.input,
    output: terminal.output,
    createClient: backend.create as never,
  });
  const screen = terminal.screen();

  // Vale para todos os caminhos: chave e senha nunca saem, e o terminal volta ao normal.
  expect(screen).not.toContain(KEY);
  expect(screen).not.toContain(PASSWORD);
  expect(screen).not.toContain("Segredo");
  for (const method of ["log", "info", "warn", "error", "debug"] as const) expect(console[method]).not.toHaveBeenCalled();
  expect(terminal.isRaw()).toBe(false);

  return { code, screen, backend };
}

const WRITES: Step[] = ["createUser", "updateUser", "upsert"];
const writes = (backend: ReturnType<typeof fakeBackend>) => backend.steps().filter((step) => WRITES.includes(step));
const existing = { id: "u1", email: EMAIL };

describe("rodado pelo npm", () => {
  it("sem .env.local nem terminal, mostra só a mensagem do script", () => {
    const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
    const [program, ...args] = scripts["criar-admin"].split(" ");
    expect(program).toBe("node");

    const folder = mkdtempSync(path.join(tmpdir(), "criar-admin-"));
    try {
      const script = path.resolve(args.pop());
      const { status, stdout, stderr } = spawnSync(process.execPath, [...args, script], { cwd: folder, encoding: "utf8" });

      expect(stderr).toBe("");
      expect(stdout).toMatch(/^Preciso de um terminal/);
      expect(status).toBe(1);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

describe(".env.local", () => {
  it("lê as variáveis do arquivo, na pasta de onde foi chamado", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "criar-admin-"));
    try {
      // Com a chave errada de propósito: o script para antes de qualquer pergunta.
      writeFileSync(
        path.join(folder, ".env.local"),
        "NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nSUPABASE_SECRET_KEY=sb_publishable_abc\n",
      );
      const fakeTty = "data:text/javascript,process.stdin.isTTY=process.stdout.isTTY=true";
      const env: NodeJS.ProcessEnv = { ...process.env };
      delete env.NEXT_PUBLIC_SUPABASE_URL;
      delete env.SUPABASE_SECRET_KEY;

      const { status, stdout } = spawnSync(
        process.execPath,
        ["--import", fakeTty, path.resolve("scripts/criar-admin.mjs")],
        { cwd: folder, env, encoding: "utf8" },
      );

      expect(stdout).toContain("chave publicável");
      expect(status).toBe(1);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

describe("antes de começar", () => {
  it("recusa argumento sem repetir o que foi digitado", async () => {
    const { code, screen, backend } = await run([], { argv: [PASSWORD] });

    expect(code).toBe(1);
    expect(screen).toContain("npm run criar-admin");
    expect(screen).toContain("escolha outra");
    expect(backend.create).not.toHaveBeenCalled();
  });

  it.each([
    { input: false, output: true },
    { input: true, output: false },
  ])("exige um terminal de verdade: %j", async (tty) => {
    const { code, screen, backend } = await run([], { tty });

    expect(code).toBe(1);
    expect(screen).toContain("PowerShell");
    expect(backend.create).not.toHaveBeenCalled();
  });

  it.each([
    [{ SUPABASE_SECRET_KEY: KEY }, ["NEXT_PUBLIC_SUPABASE_URL"]],
    [{ NEXT_PUBLIC_SUPABASE_URL: LOCAL.NEXT_PUBLIC_SUPABASE_URL }, ["SUPABASE_SECRET_KEY"]],
    [{}, ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"]],
  ])("diz o que falta e onde fica: %j", async (env, names) => {
    const { code, screen, backend } = await run([], { env });

    expect(code).toBe(1);
    for (const name of names) expect(screen).toContain(name);
    expect(screen).toContain(".env.local");
    expect(backend.create).not.toHaveBeenCalled();
  });

  it.each([
    ["abc.supabase.co", "não é um endereço válido"],
    ["não é endereço", "não é um endereço válido"],
    ["ftp://127.0.0.1", "não é um endereço válido"],
    [KEY, "não é um endereço válido"],
    ["http://abc.supabase.co", "https://"],
    ["http://127.0.0.1.exemplo.com", "https://"],
    ["http://exemplo.com/127.0.0.1", "https://"],
  ])("recusa o endereço %s", async (url, explanation) => {
    // As respostas estão prontas: quem aceitar o endereço vai até o fim.
    const { code, screen, backend } = await run(["sim" + ENTER, ...HAPPY], {
      env: { ...LOCAL, NEXT_PUBLIC_SUPABASE_URL: url },
    });

    expect(code).toBe(1);
    expect(screen).toContain(explanation);
    expect(backend.create).not.toHaveBeenCalled();
  });

  it.each(["http://localhost:54321", "http://[::1]:54321"])("aceita %s como local", async (url) => {
    const { code, screen } = await run(HAPPY, { env: { ...LOCAL, NEXT_PUBLIC_SUPABASE_URL: url } });

    expect(code).toBe(0);
    expect(screen).toContain("local");
    expect(screen).not.toContain("DE VERDADE");
  });

  it.each(["segredo", "eyJhbGciOi.x.y", `${KEY}\nx`, `${KEY} x`])("recusa a chave malformada %j", async (key) => {
    const { code, screen, backend } = await run([], { env: { ...LOCAL, SUPABASE_SECRET_KEY: key } });

    expect(code).toBe(1);
    expect(screen).toContain("sb_secret_");
    expect(screen).not.toContain(key);
    expect(backend.create).not.toHaveBeenCalled();
  });

  it("explica quando a chave é a publicável", async () => {
    const { code, screen } = await run([], { env: { ...LOCAL, SUPABASE_SECRET_KEY: "sb_publishable_abc" } });

    expect(code).toBe(1);
    expect(screen).toContain("publicável");
    expect(screen).not.toContain("sb_publishable_abc");
  });

  it("cria o cliente sem guardar sessão", async () => {
    const { backend } = await run();

    expect(backend.create).toHaveBeenCalledWith(LOCAL.NEXT_PUBLIC_SUPABASE_URL, KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  });
});

describe("banco de verdade", () => {
  it("avisa qual é e só segue com sim", async () => {
    const { code, screen } = await run(["sim" + ENTER, ...HAPPY], { env: REMOTE });

    expect(code).toBe(0);
    expect(screen).toContain("DE VERDADE");
    expect(screen).toContain("abc.supabase.co");
    expect(screen).not.toContain("não parece certo");
  });

  it.each(["", "s", "não", "yes"])("cancela com %j, sem tocar em nada", async (reply) => {
    // As respostas seguintes estão prontas: quem não parar aqui vai até o fim.
    const { code, screen, backend } = await run([reply + ENTER, ...HAPPY], { env: REMOTE });

    expect(code).toBe(1);
    expect(screen).toContain("Nada foi feito");
    expect(screen).not.toContain("E-mail");
    expect(backend.calls).toEqual([]);
  });
});

describe("e-mail", () => {
  it("tira espaços e usa minúsculas", async () => {
    const { backend } = await run([`  Dona@Example.COM ${ENTER}`, ...HAPPY.slice(1)]);

    expect(backend.calls.find(([step]) => step === "createUser")?.[1]).toMatchObject({ email: EMAIL });
  });

  it("pede de novo quando está errado", async () => {
    const { code } = await run(["dona" + ENTER, ...HAPPY]);

    expect(code).toBe(0);
  });

  it.each(["joão@example.com", "maria@exemplo,com.br", "maria@exemplo", "a b@example.com", "maria@exemplo..com"])(
    "recusa %s antes de pedir a senha",
    async (email) => {
      const { screen, backend } = await run([email + ENTER, CTRL_C]);

      expect(screen).toContain("não parece certo");
      expect(backend.calls).toEqual([]);
    },
  );

  it("desiste depois de três erros", async () => {
    const { code, backend } = await run(["a" + ENTER, "b@c" + ENTER, ENTER, ...HAPPY]);

    expect(code).toBe(1);
    expect(backend.calls).toEqual([]);
  });

  it("acha a conta que está depois da primeira página, sem diferenciar maiúsculas", async () => {
    const others = Array.from({ length: 1500 }, (_, index) => ({ id: `x${index}`, email: `x${index}@example.com` }));
    const backend = fakeBackend({ users: [...others, { id: "u1", email: "Dona@example.com" }], roles: { u1: "admin" } });

    const { code } = await run(HAPPY, { backend });

    expect(code).toBe(0);
    expect(writes(backend)).toEqual(["updateUser"]);
  });

  it("só cria depois de ver todas as páginas", async () => {
    const others = Array.from({ length: 1000 }, (_, index) => ({ id: `x${index}`, email: `x${index}@example.com` }));
    const backend = fakeBackend({ users: others });

    await run(HAPPY, { backend });

    expect(backend.calls.filter(([step]) => step === "listUsers").map(([, page]) => page)).toEqual([1, 2]);
    expect(writes(backend)).toEqual(["createUser", "upsert"]);
  });
});

describe("o que grava", () => {
  it("conta nova: cria confirmada e depois marca como administrador", async () => {
    const { code, screen, backend } = await run();

    expect(code).toBe(0);
    expect(backend.calls.slice(-2)).toEqual([
      ["createUser", { email: EMAIL, password: PASSWORD, email_confirm: true }],
      ["upsert", { id: "novo", role: "admin" }],
    ]);
    expect(screen).toContain("criada");
  });

  it("conta nova: se o perfil falhar, manda rodar de novo", async () => {
    const backend = fakeBackend({ fail: { upsert: { message: PASSWORD, status: 500, code: "XX000" } } });

    const { code, screen } = await run(HAPPY, { backend });

    expect(code).toBe(1);
    expect(screen).toContain("A conta foi criada");
    expect(screen).toContain("de novo");
  });

  it("já é administrador: só troca a senha", async () => {
    const backend = fakeBackend({ users: [existing], roles: { u1: "admin" } });

    const { code, screen } = await run(HAPPY, { backend });

    expect(code).toBe(0);
    expect(writes(backend)).toEqual(["updateUser"]);
    expect(backend.calls.at(-1)?.[1]).toEqual({ id: "u1", password: PASSWORD, email_confirm: true });
    expect(screen).toContain("senha trocada");
  });

  it.each([{ u1: "none" }, {}])("conta comum (%j): pede sim, troca a senha e só então promove", async (roles) => {
    const backend = fakeBackend({ users: [existing], roles: roles as Record<string, string> });

    const { code } = await run([EMAIL + ENTER, "sim" + ENTER, ...HAPPY.slice(1)], { backend });

    expect(code).toBe(0);
    expect(writes(backend)).toEqual(["updateUser", "upsert"]);
    expect(backend.calls.at(-1)?.[1]).toEqual({ id: "u1", role: "admin" });
  });

  it("conta comum: recusou, nada muda", async () => {
    const backend = fakeBackend({ users: [existing] });

    const { code, screen } = await run([EMAIL + ENTER, "nao" + ENTER, ...HAPPY.slice(1)], { backend });

    expect(code).toBe(1);
    expect(screen).toContain("Nada foi feito");
    expect(screen).not.toContain("Senha (");
    expect(writes(backend)).toEqual([]);
  });

  it("não promove quando a troca de senha falha", async () => {
    const backend = fakeBackend({ users: [existing], fail: { updateUser: { message: PASSWORD, status: 500 } } });

    const { code } = await run([EMAIL + ENTER, "sim" + ENTER, ...HAPPY.slice(1)], { backend });

    expect(code).toBe(1);
    expect(writes(backend)).toEqual(["updateUser"]);
  });

  it("conta comum: se a promoção falhar, diz que a senha já mudou", async () => {
    const backend = fakeBackend({ users: [existing], fail: { upsert: { message: PASSWORD, status: 500 } } });

    const { code, screen } = await run([EMAIL + ENTER, "sim" + ENTER, ...HAPPY.slice(1)], { backend });

    expect(code).toBe(1);
    expect(screen).toContain("A senha foi trocada");
  });
});

describe("senha", () => {
  const password = (first: string, second = first) => [first + ENTER, second + ENTER];
  const created = (backend: ReturnType<typeof fakeBackend>) =>
    (backend.calls.find(([step]) => step === "createUser")?.[1] as { password: string } | undefined)?.password;

  it.each([
    ["curta", password("Segredo"), "8"],
    ["longa demais em bytes", password("Segredo" + "é".repeat(33)), "longa"],
    ["diferente na repetição", password(PASSWORD, PASSWORD + " "), "iguais"],
  ])("%s: explica e pede de novo", async (_, wrong, explanation) => {
    const backend = fakeBackend();
    // `run` já garante que nada digitado com "Segredo" aparece na tela.
    const { code, screen } = await run(
      [EMAIL + ENTER, ...(wrong[0].startsWith(PASSWORD) ? wrong : [wrong[0]]), ...password(PASSWORD)],
      { backend },
    );

    expect(code).toBe(0);
    expect(screen).toContain(explanation);
    expect(created(backend)).toBe(PASSWORD);
  });

  it.each(["12345678", "a".repeat(72), "é".repeat(36), "  com espaços  "])("aceita %j sem cortar", async (value) => {
    const backend = fakeBackend();

    const { code } = await run([EMAIL + ENTER, ...password(value)], { backend });

    expect(code).toBe(0);
    expect(created(backend)).toBe(value);
  });

  it("sai com erro depois de três tentativas, sem gravar", async () => {
    const backend = fakeBackend();

    const { code, screen } = await run([EMAIL + ENTER, "a" + ENTER, "b" + ENTER, "c" + ENTER], { backend });

    expect(code).toBe(1);
    expect(screen).toContain("Nada foi alterado");
    expect(writes(backend)).toEqual([]);
  });

  it("não mostra nada do que é digitado, nem asterisco", async () => {
    const typed = "QWZXKJ-qwzxkj";
    const { screen } = await run([EMAIL + ENTER, ...password(typed)]);

    for (const letter of ["Q", "W", "Z", "X", "K", "J", "*"]) expect(screen.split("Senha (")[1]).not.toContain(letter);
  });

  it("aceita correção com backspace, texto colado em pedaços e acentos", async () => {
    const backend = fakeBackend();

    await run([EMAIL + ENTER, `ação-secretax${BACKSPACE}${ENTER}`, "ação-secreta" + ENTER], { backend });

    expect(created(backend)).toBe("ação-secreta");
  });

  it("não traz de volta a resposta anterior com a seta para cima", async () => {
    const backend = fakeBackend();

    const { code } = await run([EMAIL + ENTER, PASSWORD + ENTER, "\x1b[A" + ENTER, ...password("12345678")], {
      backend,
    });

    expect(code).toBe(0);
    expect(created(backend)).toBe("12345678");
  });
});

describe("cancelar", () => {
  const questions: [string, string[], Record<string, string>][] = [
    ["a confirmação do banco", [], REMOTE],
    ["o e-mail", [], LOCAL],
    ["a confirmação de promover", [EMAIL + ENTER], LOCAL],
    ["a senha", [EMAIL + ENTER, "sim" + ENTER], LOCAL],
    ["a repetição da senha", [EMAIL + ENTER, "sim" + ENTER, PASSWORD + ENTER], LOCAL],
  ];

  describe.each(questions)("n%s", (_, before, env) => {
    it.each([
      ["Ctrl+C", CTRL_C, 130],
      ["Ctrl+D", CTRL_D, 1],
      ["Ctrl+D com texto digitado", "abc" + CTRL_D, 1],
    ])("com %s sai sem gravar", async (_key, keys, expected) => {
      const backend = fakeBackend({ users: [existing] });

      const { code, screen } = await run([...before, keys], { env, backend });

      expect(code).toBe(expected);
      expect(screen).toContain("Nada foi feito");
      expect(writes(backend)).toEqual([]);
    });
  });
});

describe("erros", () => {
  const cases: [string, FakeError, RegExp][] = [
    ["sem conexão", { message: "fetch failed", status: 0 }, /falar com o banco/],
    ["chave recusada", { message: "Invalid API key", status: 401 }, /chave secreta não foi aceita/],
    ["sem a tabela", { message: "x", status: 404, code: "PGRST205" }, /não foi preparado/],
    ["sem permissão", { message: "x", status: 403, code: "42501" }, /recusou o acesso/],
    ["banco fora do ar", { message: "x", status: 503 }, /fora do ar.*503/],
    ["desconhecido", { message: "x", status: 418, code: "teapot" }, /código teapot, status 418/],
  ];

  it.each(cases)("traduz: %s", async (_, failure, expected) => {
    const backend = fakeBackend({
      fail: { selectProfile: { ...failure, message: `${failure.message} ${KEY} ${PASSWORD}` } },
    });

    const { code, screen } = await run(HAPPY, { backend });

    expect(code).toBe(1);
    expect(screen).toMatch(expected);
    // O erro aparece antes de pedir a senha.
    expect(screen).not.toContain("Senha (");
    expect(writes(backend)).toEqual([]);
  });

  it.each([
    ["weak_password", /senha.*fraca/i],
    ["email_exists", /de novo/],
    ["validation_failed", /Confira o e-mail/],
  ])("traduz %s ao criar", async (code, expected) => {
    const backend = fakeBackend({ fail: { createUser: { message: PASSWORD, status: 422, code } } });

    const result = await run(HAPPY, { backend });

    expect(result.code).toBe(1);
    expect(result.screen).toMatch(expected);
  });

  it("não repete um código estranho vindo do servidor", async () => {
    const backend = fakeBackend({ fail: { listUsers: { message: "x", status: 400, code: `ruim ${KEY}` } } });

    const { code } = await run(HAPPY, { backend });

    expect(code).toBe(1);
  });

  it.each<Step>(["listUsers", "selectProfile", "createUser", "upsert"])(
    "não vaza nada se %s estourar",
    async (crash) => {
      const { code } = await run(HAPPY, { backend: fakeBackend({ crash }) });

      expect(code).toBe(1);
    },
  );

  it("não vaza nada se a criação do cliente estourar", async () => {
    const backend = fakeBackend();
    backend.create.mockImplementation(() => {
      throw new Error(`${KEY} ${PASSWORD}`);
    });

    const { code } = await run(HAPPY, { backend });

    expect(code).toBe(1);
  });
});
