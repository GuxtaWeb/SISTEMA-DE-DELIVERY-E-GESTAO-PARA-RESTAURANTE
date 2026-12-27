import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type ClosedDay = {
  /** "AAAA-MM-DD" no fuso do restaurante, como `today`. */
  selected: string;
  today: string;
  isLoading: boolean;
  hasFailed: boolean;
  onChange: (day: string) => void;
  onRetry: () => void;
};

const MIN_DAY = "2000-01-01";

/** De que dia são os encerrados da lista. */
export function DayPicker({ day }: { day: ClosedDay }) {
  const input = useRef<HTMLInputElement>(null);
  const { selected, today } = day;
  // Telas escondidas continuam na página: id fixo se repetiria.
  const id = useId();

  // O campo é solto: preso ao estado, digitar o ano o apagaria a cada tecla.
  // Só o que muda por fora (voltar para hoje, virar o dia) volta a ele.
  useEffect(() => {
    if (selected === today) input.current!.value = today;
  }, [selected, today]);

  return (
    <div className="flex items-center gap-2 px-2 pb-2 max-[19rem]:flex-wrap">
      <label htmlFor={id} className="font-semibold">
        Dia
      </label>
      <Input
        ref={input}
        id={id}
        type="date"
        defaultValue={selected}
        min={MIN_DAY}
        max={today}
        className="h-11 flex-1 max-[19rem]:basis-full max-[19rem]:px-2"
        onChange={({ target: { value } }) => {
          if (value >= MIN_DAY && value <= today) day.onChange(value);
        }}
      />
      {selected !== today && (
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => day.onChange(today)}
        >
          Voltar para hoje
        </Button>
      )}
    </div>
  );
}
