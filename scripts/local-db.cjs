// O banco deste computador, para o comando `e2e` e para os testes dele.
// CommonJS: o Playwright carrega assim os testes, e o Node aceita dos dois lados.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- arquivo CommonJS
const { spawnSync } = require("node:child_process");

/** Os testes gravam e apagam: só valem neste computador. @param {string} address */
function isLocal(address) {
  try {
    const { protocol, hostname } = new URL(address);
    return protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
  } catch {
    return false;
  }
}

/** Direto no Postgres do Docker. @param {string} text */
function sql(text) {
  const { status, stdout, stderr } = spawnSync(
    "docker",
    "exec -i supabase_db_delivery-restaurante psql -U postgres -d postgres -qAt -v ON_ERROR_STOP=1".split(" "),
    { input: text, encoding: "utf8" },
  );
  if (status !== 0) throw new Error(`O SQL do teste falhou. ${stderr ?? ""}`);
  return stdout.trim();
}

module.exports = { isLocal, sql };
