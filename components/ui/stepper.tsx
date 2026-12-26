import { Minus, Plus, Trash2 } from "lucide-react";

type Props = {
  value: number;
  /** O que está sendo contado, para o leitor de tela: "X-Tacho". */
  label: string;
  /** Em zero, o último toque no menos tira o item e vira uma lixeira. */
  min?: 0 | 1;
  max: number;
  onChange: (value: number) => void;
  /** É um número, e não um item: chegar a zero não tira nada. */
  isCount?: boolean;
};

const button =
  "grid size-12 max-[19rem]:size-[max(44px,14vw)] cursor-pointer place-items-center rounded-full transition-[background-color,scale] duration-120 hover:bg-muted active:scale-90 disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-[1.15rem]";

/** Quantidade com menos e mais. Com a letra muito grande, os botões param de crescer. */
export function Stepper({
  value,
  label,
  min = 1,
  max,
  onChange,
  isCount,
}: Props) {
  const willRemove = !isCount && min === 0 && value === 1;

  return (
    <div
      role="group"
      aria-label={`Quantidade de ${label}`}
      className="flex w-fit items-center rounded-full border border-input"
    >
      <button
        type="button"
        aria-label={willRemove ? `Tirar ${label}` : "Diminuir"}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className={button}
      >
        {willRemove ? (
          <Trash2 strokeWidth={1.75} />
        ) : (
          <Minus strokeWidth={2} />
        )}
      </button>
      <output className="min-w-6 text-center font-bold tabular-nums">
        {value}
      </output>
      <button
        type="button"
        aria-label="Aumentar"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={button}
      >
        <Plus strokeWidth={2} />
      </button>
    </div>
  );
}
