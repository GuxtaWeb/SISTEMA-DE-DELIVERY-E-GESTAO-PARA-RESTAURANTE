import { unstable_rethrow } from "next/navigation";

/** Um por visita: hoje ou este mês escolhidos não são lidos duas vezes. */
export function createSalesReader<Sales>(
  read: (period: { from: string; to: string }) => Promise<Sales>,
) {
  const asked = new Map<string, Promise<Sales>>();

  return (from: string, to: string) => {
    const key = `${from} ${to}`;
    const reading = asked.get(key) ?? read({ from, to });
    asked.set(key, reading);
    return reading;
  };
}

/** Nulo é leitura que falhou: o bloco avisa, e os outros seguem. */
export async function attempt<Data>(
  reading: Promise<Data>,
  what = "as vendas",
): Promise<Data | null> {
  try {
    return await reading;
  } catch (error) {
    unstable_rethrow(error);
    // O serviço só põe o código na mensagem, entre parênteses.
    const code = /^Não deu para ler [^(]+ \(([A-Z0-9]+)\)\.$/.exec(
      (error as Error).message,
    )?.[1];
    console.error(`Não deu para ler ${what}.`, { code });
    return null;
  }
}
