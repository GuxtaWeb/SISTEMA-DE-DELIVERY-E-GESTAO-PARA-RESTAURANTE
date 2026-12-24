/* Data e hora do `datetime-local`, sempre no fuso do restaurante. */

const HOUR = 3_600_000;

const LOCAL = /^20\d\d-\d\d-\d\dT\d\d:\d\d$/;

/** O texto como se fosse UTC, em ms. */
const asUtc = (local: string) => Date.parse(`${local}:00Z`);

/** "AAAA-MM-DDTHH:mm" de uma data que existe (31/02 não). */
export function isLocalDateTime(text: string): boolean {
  if (!LOCAL.test(text)) return false;
  const utc = asUtc(text);
  // Volta igual: o que passa do fim do mês vira outro dia.
  return !Number.isNaN(utc) && new Date(utc).toISOString().startsWith(text);
}

/** O que o relógio da parede marca no instante, em ms como se fosse UTC. */
function wallClock(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)!.value);

  return Date.UTC(
    read("year"),
    read("month") - 1,
    read("day"),
    read("hour"),
    read("minute"),
    read("second"),
  );
}

/**
 * Hora repetida (fim do horário de verão) vale a primeira; hora que não existe
 * (começo) avança para o primeiro instante válido.
 */
export function toInstant(local: string, timeZone: string): Date {
  if (!isLocalDateTime(local)) throw new RangeError("Data inválida.");
  const wall = asUtc(local);

  // As diferenças para o UTC de antes e de depois de uma possível mudança.
  const candidates = [wall - 36 * HOUR, wall + 36 * HOUR]
    .map((near) => wall - (wallClock(near, timeZone) - near))
    .sort((a, b) => a - b);
  const exact = candidates.find((at) => wallClock(at, timeZone) === wall);
  if (exact !== undefined) return new Date(exact);

  // No salto: procura o instante em que o relógio pula para depois da hora.
  let [before, after] = candidates;
  while (after - before > 1000) {
    const middle = before + Math.floor((after - before) / 2000) * 1000;
    if (wallClock(middle, timeZone) < wall) before = middle;
    else after = middle;
  }
  return new Date(after);
}

export function toLocalInput(iso: string, timeZone: string): string {
  const wall = wallClock(Date.parse(iso), timeZone);
  return new Date(wall).toISOString().slice(0, 16);
}
