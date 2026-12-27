import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";

/*
 * Tudo o que o navegador consegue chamar no servidor. Entrada nova aberta ao
 * público só passa daqui escrita nesta lista, depois de revista: validação,
 * limite de chamadas e o que ela devolve. As do painel são atacadas uma a uma
 * em tests/db/painel-trancado.test.ts, que as acha pelos mesmos caminhos.
 */
const PUBLIC = [
  "/app/(store)/checkout/actions.ts",
  "/app/(store)/checkout/enviado/route.ts",
  "/app/(store)/pedido/[id]/agora/route.ts",
  "/app/admin/login/actions.ts",
  "/app/api/catalogo/agora/route.ts",
  "/app/api/catalogo/route.ts",
];

const isAttackedByTest = (file: string) =>
  file === "/services/realtime-token.ts" ||
  /^\/app\/admin\/\(painel\)\/(.*\/)?([^/]*actions|route)\.ts$/.test(file);

const files = ["app", "components", "lib", "services", "config"].flatMap((root) =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .map((file) => `/${root}/${file.replaceAll("\\", "/")}`)
    .filter((file) => /(?<!\.test)\.tsx?$/.test(file)),
);

test("toda ação e rota é pública por escolha ou atacada no teste do painel", () => {
  const entries = files.filter(
    (file) =>
      /\/route\.tsx?$/.test(file) ||
      /^\s*["']use server["']/m.test(readFileSync(`.${file}`, "utf8")),
  );

  expect(entries.filter((file) => !isAttackedByTest(file)).sort()).toEqual(
    PUBLIC,
  );
  // As do painel também foram achadas: a busca não está vazia.
  expect(entries.filter(isAttackedByTest).length).toBeGreaterThanOrEqual(15);
});
