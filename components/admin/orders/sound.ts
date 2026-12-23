import { createStore } from "@/lib/utils/store";

/** Ligado ou não. Sem preferência gravada: o navegador pede o toque a cada visita. */
export const soundStore = createStore(() => false);

let context: AudioContext | null = null;

/** Só em resposta a um toque: é quando o navegador deixa o áudio nascer. */
export async function turnSoundOn() {
  context ??= new AudioContext();
  if (!(await wake())) return;
  soundStore.set(true);
  ring();
}

export function turnSoundOff() {
  soundStore.set(false);
}

export async function playArrival() {
  if (!soundStore.get()) return;
  if (await wake()) ring();
  else soundStore.set(false);
}

/** Aba em segundo plano ou bloqueio do iPhone suspendem o áudio. */
export async function wake(): Promise<boolean> {
  if (!context) return false;
  if (context.state !== "running") {
    // Há navegador em que a retomada sem toque nunca responde.
    await Promise.race([
      context.resume().catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 500)),
    ]);
  }
  return context.state === "running";
}

/** Três notas subindo, como sineta de balcão, repetidas uma vez. */
function ring() {
  const audio = context!;
  [880, 1109, 1319, 880, 1109, 1319].forEach((frequency, index) => {
    const at = audio.currentTime + index * 0.14 + (index > 2 ? 0.18 : 0);
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.type = "triangle";
    note.frequency.value = frequency;
    // Sobe e desce em rampa, para não estalar; o pico fica longe do teto.
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.5, at + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    note.connect(volume).connect(audio.destination);
    note.start(at);
    note.stop(at + 0.22);
  });
}
