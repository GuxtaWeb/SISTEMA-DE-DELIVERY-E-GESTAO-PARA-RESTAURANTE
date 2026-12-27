/** `crypto.randomUUID` não existe em http, como ao testar no celular pela rede. */
export function randomId(): string {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (
      Number(digit) ^
      (crypto.getRandomValues(new Uint8Array(1))[0] &
        (15 >> (Number(digit) / 4)))
    ).toString(16),
  );
}
