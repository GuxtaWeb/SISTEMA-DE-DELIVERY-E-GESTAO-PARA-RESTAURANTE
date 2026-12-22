/** Espera o navegador ficar livre. O Safari não tem requestIdleCallback. */
export function whenIdle(callback: () => void): () => void {
  if ("requestIdleCallback" in window) {
    const id = requestIdleCallback(callback, { timeout: 2500 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(callback, 600);
  return () => clearTimeout(id);
}
