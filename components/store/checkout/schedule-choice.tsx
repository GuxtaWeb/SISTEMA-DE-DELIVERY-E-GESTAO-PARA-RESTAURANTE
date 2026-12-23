import { CalendarClock, Clock } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { ChoiceCard } from "@/components/ui/choice-card";
import { FieldError } from "@/components/ui/field";
import type { Slot } from "@/lib/calculations/store-hours";
import { describeSlotDay, formatTime } from "@/lib/restaurant/hours-text";
import type { CheckoutForm } from "@/types/checkout";
import type { Schedule } from "./use-schedule";

const TITLE = "mb-3 text-lg/snug font-bold";
const CARDS = "grid gap-2 sm:grid-cols-2";
const DAYS = "flex flex-wrap gap-2";
const TIMES = "mt-4 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2";

type Props = {
  schedule: Schedule;
  /** Quanto demora pedindo para agora. */
  estimate: string;
};

/** Para quando é o pedido. Fechada, só resta marcar. */
export function ScheduleChoice({ schedule, estimate }: Props) {
  const { register, setValue, clearErrors, formState } =
    useFormContext<CheckoutForm>();
  const { isOpen, isAsking, slots, chosen, today } = schedule;
  const id = useId();
  const [openDay, setOpenDay] = useState<string | null>(null);
  const days = [...new Map(slots.map((slot) => [slot.day, slot])).values()];
  const wanted = openDay ?? slots.find(({ at }) => at === chosen)?.day;
  const day = days.find((slot) => slot.day === wanted) ?? days[0];
  const error =
    formState.errors.scheduledFor?.message ?? formState.errors.when?.message;
  const described = error ? `${id}-erro` : undefined;
  const forgive = () => clearErrors(["when", "scheduledFor"]);
  const card = register("when", { onChange: forgive });

  // O horário em foco pode vencer ou sair: sem isto, o foco cairia no começo da página.
  const block = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!focused.current || focused.current.isConnected) return;
    focused.current = null;
    const find = (selector: string) =>
      block.current?.querySelector<HTMLInputElement>(selector);
    (find('[name="scheduledFor"]') ?? find('[name="when"]:checked'))?.focus();
  });

  // Agendamento desligado com o foco aqui: o bloco sai inteiro, e o foco vai ao botão.
  useLayoutEffect(() => {
    const element = block.current;
    const form = element?.closest("form");
    return () => {
      if (!element?.contains(document.activeElement)) return;
      form?.querySelector<HTMLElement>('[type="submit"]')?.focus();
    };
  }, []);

  function choose({ at, day }: Slot) {
    setOpenDay(day);
    setValue("scheduledFor", at);
    // Se a loja abrir com a tela aberta, a escolha continua valendo.
    setValue("when", "later");
    forgive();
  }

  return (
    <div
      ref={block}
      onFocus={({ target }) => (focused.current = target)}
      onBlur={({ target }) => {
        if (target.isConnected) focused.current = null;
      }}
      className="mt-8 animate-rise"
    >
      <h3 id={id} className={TITLE}>
        Para quando?
      </h3>
      {isOpen && (
        <div
          role="radiogroup"
          aria-labelledby={id}
          aria-describedby={described}
          className={CARDS}
        >
          <ChoiceCard
            icon={Clock}
            title="O quanto antes"
            description={estimate}
            value="now"
            {...card}
          />
          <ChoiceCard
            icon={CalendarClock}
            title="Marcar horário"
            description="Escolha o dia e a hora"
            value="later"
            {...card}
          />
        </div>
      )}
      {error && (
        <div id={described} className="mt-3">
          <FieldError>{error}</FieldError>
        </div>
      )}
      {isAsking && (
        <div className={`animate-rise ${isOpen || error ? "mt-4" : ""}`}>
          {day ? (
            <>
              <div role="radiogroup" aria-label="Dia" className={DAYS}>
                {days.map((slot) => (
                  <Chip
                    key={slot.day}
                    name="scheduleDay"
                    value={slot.day}
                    checked={slot.day === day.day}
                    onChange={() => setOpenDay(slot.day)}
                    className="px-4.5"
                  >
                    {describeSlotDay(slot, today)}
                  </Chip>
                ))}
              </div>
              <div
                key={day.day}
                role="radiogroup"
                aria-label={`Horário, ${describeSlotDay(day, today)}`}
                aria-describedby={described}
                className={`animate-rise ${TIMES}`}
              >
                {slots
                  .filter((slot) => slot.day === day.day)
                  .map((slot) => (
                    <Chip
                      key={slot.at}
                      name="scheduledFor"
                      value={slot.at}
                      checked={slot.at === chosen}
                      onChange={() => choose(slot)}
                      className="px-1 text-center leading-tight"
                    >
                      {/* "meia-noite" não cabe na ficha. */}
                      {slot.time === "00:00" ? "0h" : formatTime(slot.time)}
                    </Chip>
                  ))}
              </div>
            </>
          ) : (
            <p className="text-pretty text-muted-foreground">
              Não há mais horários para marcar.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Chip({
  className,
  children,
  ...input
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <label
      className={`relative flex h-12 cursor-pointer items-center justify-center rounded-full border border-input text-[0.95rem] font-semibold tabular-nums transition-[background-color,border-color,color,scale] duration-240 hover:bg-muted active:scale-97 has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${className}`}
    >
      <input type="radio" className="sr-only" {...input} />
      {children}
    </label>
  );
}

/** O lugar do bloco enquanto o carrinho chega, com a mesma altura. */
export function ScheduleSkeleton({
  isOpen,
  slots,
}: {
  isOpen: boolean;
  slots: Slot[];
}) {
  const days = [...new Set(slots.map(({ day }) => day))];

  return (
    <div className="mt-8">
      <div className={`${TITLE} flex h-6 items-center`}>
        <div className="h-4 w-28 rounded bg-muted" />
      </div>
      {isOpen ? (
        <div className={CARDS}>
          <div className="h-19 rounded-2xl bg-muted" />
          <div className="h-19 rounded-2xl bg-muted" />
        </div>
      ) : (
        <>
          <div className={DAYS}>
            {days.map((day) => (
              <div key={day} className="h-12 w-28 rounded-full bg-muted" />
            ))}
          </div>
          <div className={TIMES}>
            {slots
              .filter(({ day }) => day === days[0])
              .map(({ at }) => (
                <div key={at} className="h-12 rounded-full bg-muted" />
              ))}
          </div>
        </>
      )}
    </div>
  );
}
