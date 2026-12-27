// Carregado antes do Next só por `npm run e2e`. O WebKit não guarda cookie `Secure` em
// http://localhost, como o Chrome e o Firefox guardam, e a entrada no painel não
// valeria. Só para ele, e só neste servidor de teste, o cookie vai sem a marca.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- arquivo CommonJS
const { ServerResponse } = require("node:http");

const isWebKit = (/** @type {string} */ agent) =>
  agent.includes("AppleWebKit") && !agent.includes("Chrome");

const { writeHead } = ServerResponse.prototype;
/** @this {import("node:http").ServerResponse} @param {any[]} args */
ServerResponse.prototype.writeHead = function (...args) {
  const cookies = this.getHeader("set-cookie");
  if (cookies && isWebKit(this.req.headers["user-agent"] ?? "")) {
    this.setHeader(
      "set-cookie",
      [cookies].flat().map((cookie) => String(cookie).replace(/;\s*Secure/i, "")),
    );
  }
  return Reflect.apply(writeHead, this, args);
};
