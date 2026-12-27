// Carregado antes do Next só por `npm run e2e`: soma ao relógio do servidor os
// milissegundos escritos em E2E_CLOCK_FILE, para os testes da meia-noite e da
// sessão que vence. Zero é a hora certa.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- arquivo CommonJS
const { readFileSync } = require("node:fs");

const RealDate = Date;
const realNow = Date.now.bind(Date);
const file = process.env.E2E_CLOCK_FILE;
let shift = 0;

function readShift() {
  try {
    shift = Number(readFileSync(file, "utf8")) || 0;
  } catch {
    // Sendo gravado neste instante: vale o anterior.
  }
}

readShift();
setInterval(readShift, 200).unref();

const now = () => realNow() + shift;
RealDate.now = now;
globalThis.Date = new Proxy(RealDate, {
  construct: (target, args, newTarget) =>
    Reflect.construct(target, args.length > 0 ? args : [now()], newTarget),
  apply: () => new RealDate(now()).toString(),
});
