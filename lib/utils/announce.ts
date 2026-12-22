/** Região que os leitores de tela acompanham. Fica no layout da loja. */
export const ANNOUNCER_ID = "avisos";

/** Conta em voz alta o que aconteceu, para quem não vê a animação. */
export function announce(message: string) {
  const region = document.getElementById(ANNOUNCER_ID);
  if (!region) return;
  // Texto igual ao anterior não seria lido de novo.
  region.textContent = region.textContent === message ? `${message} ` : message;
}
