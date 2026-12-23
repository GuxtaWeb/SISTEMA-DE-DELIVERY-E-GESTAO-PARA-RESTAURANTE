import { useEffect, useMemo, useRef } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useMinute } from "@/hooks/use-store-status";
import {
  canScheduleAt,
  getStoreStatus,
  listSlots,
  toSlot,
  type Slot,
} from "@/lib/calculations/store-hours";
import { leadMinutes, slotGoneText } from "@/lib/checkout/schedule";
import { describeSlot } from "@/lib/restaurant/hours-text";
import { announce } from "@/lib/utils/announce";
import type { CheckoutForm } from "@/types/checkout";
import type { DeliveryQuote, Operation, Restaurant } from "@/types/restaurant";

/** Os horários de agora, relidos a cada minuto. Vazio até o navegador assumir. */
export function useSlots(operation: Operation, lead: number) {
  const now = useMinute();
  const slots = useMemo(
    () => (now ? listSlots(operation, now, lead) : []),
    [operation, now, lead],
  );
  return { now, slots };
}

/** O agendamento como a tela o mostra: o que há para escolher e o escolhido. */
export function useSchedule(
  restaurant: Restaurant,
  receiving: CheckoutForm["receiving"],
  served: Extract<DeliveryQuote, { status: "served" }> | null,
) {
  const { control, setValue, setError } = useFormContext<CheckoutForm>();
  const [when, chosen] = useWatch({
    control,
    name: ["when", "scheduledFor"],
  });
  const { operation } = restaurant;
  const lead = leadMinutes(restaurant, receiving, served);
  const { now, slots: listed } = useSlots(operation, lead);
  const isOpen = now !== null && getStoreStatus(operation, now).isOpen;

  // O já escolhido fica na lista, mesmo que a antecedência o tenha alcançado.
  const kept =
    now && chosen && canScheduleAt(operation, new Date(chosen), now)
      ? toSlot(new Date(chosen), operation.timeZone)
      : null;
  const slots: Slot[] =
    kept && !listed.some(({ at }) => at === kept.at)
      ? [...listed, kept].sort((a, b) => a.at.localeCompare(b.at))
      : listed;

  // Quem pediu para marcar continua vendo a escolha, mesmo sem horário sobrando.
  const isOffered =
    now !== null &&
    operation.scheduleDays !== null &&
    operation.mode !== "closed" &&
    (slots.length > 0 || (isOpen && when === "later"));
  const today = now ? toSlot(now, operation.timeZone).day : "";

  // Vencido, ou cedo demais para o novo destino: limpa e avisa, sem tirar o foco.
  const destination =
    receiving === "pickup" ? "pickup" : (served?.zoneId ?? "delivery");
  const last = useRef({ destination, lead });
  useEffect(() => {
    const previous = last.current;
    // CEP pela metade não é outra região: espera saber qual é.
    const isTyping =
      destination === "delivery" && previous.destination !== "pickup";
    if (!isTyping) last.current = { destination, lead };
    if (!now || !chosen) return;

    const isTooEarly =
      !isTyping &&
      destination !== previous.destination &&
      lead > previous.lead &&
      Date.parse(chosen) < now.getTime() + lead * 60_000;
    if (!isTooEarly && canScheduleAt(operation, new Date(chosen), now)) return;

    setValue("scheduledFor", "");
    if (when === "later" || !isOpen) {
      const message = slotGoneText({ isOffered, isOpen });
      setError("scheduledFor", { message });
      announce(message);
    }
  }, [
    destination,
    lead,
    now,
    chosen,
    when,
    isOffered,
    isOpen,
    operation,
    setValue,
    setError,
  ]);

  const isAsking = isOffered && (when === "later" || !isOpen);

  return {
    isOffered,
    isOpen,
    isAsking,
    slots,
    chosen,
    today,
    /** O que a comanda diz no lugar do tempo estimado. */
    summary: !isAsking
      ? undefined
      : kept
        ? describeSlot(kept, today)
        : "Falta escolher o horário.",
  };
}

export type Schedule = ReturnType<typeof useSchedule>;
