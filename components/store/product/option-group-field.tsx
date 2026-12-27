"use client";

import { Check, CircleAlert, Plus } from "lucide-react";
import { useId, type ReactNode } from "react";
import { LeaderLine } from "@/components/store/leader-line";
import { Stepper } from "@/components/ui/stepper";
import { formatBRL } from "@/lib/calculations/money";
import { describeLimits, describeMissing } from "@/lib/catalog/group-text";
import { countInGroup, missingInGroup, quantityOf } from "@/lib/catalog/selection";
import type { ChosenOption } from "@/types/cart";
import type { OptionGroup, ProductOption } from "@/types/catalog";
import type { Cents } from "@/types/order";

type Props = {
  group: OptionGroup;
  chosen: ChosenOption[];
  /** Preço do prato sem opções: o tamanho mostra o valor cheio. */
  basePriceCents: Cents;
  /** Tentou pedir sem completar este grupo. */
  isIncomplete: boolean;
  onChoose: (option: ProductOption, quantity: number) => void;
};

/** Um grupo de escolhas. O formato vem do tipo e dos limites dele. */
export function OptionGroupField(props: Props) {
  const { group, chosen, isIncomplete } = props;
  const id = useId();
  const missing = missingInGroup(group, chosen);
  const isRadio = group.maxSelect === 1 && group.kind !== "removal";

  return (
    <div
      role={isRadio ? "radiogroup" : "group"}
      aria-labelledby={id}
      aria-describedby={`${id}-limite`}
      aria-required={isRadio ? group.minSelect > 0 : undefined}
      data-group={group.id}
      tabIndex={-1}
      // Desconta a folga das barras: aqui o grupo para a 1,5rem do topo.
      className="scroll-mt-[calc(1.5rem-var(--clear-top))] pt-7 outline-none"
    >
      <div className="mb-3 flex items-baseline justify-between gap-4 max-[19rem]:flex-wrap max-[19rem]:gap-y-1">
        <h2 id={id} className="text-lg/snug font-bold">
          {group.name}
        </h2>
        <p
          id={`${id}-limite`}
          className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground"
        >
          {isIncomplete && missing > 0 ? (
            <span className="flex animate-pop items-center gap-1.5 font-semibold text-destructive">
              <CircleAlert className="size-4" strokeWidth={2} />
              {describeMissing(missing)}
            </span>
          ) : group.minSelect > 1 && missing > 0 && missing < group.minSelect ? (
            describeMissing(missing)
          ) : group.minSelect > 1 && missing === 0 ? (
            <>
              <Check className="size-4 text-primary" strokeWidth={2.5} />
              Tudo escolhido
            </>
          ) : (
            group.kind !== "removal" && describeLimits(group)
          )}
        </p>
      </div>
      {group.kind === "size" ? (
        <SizeTiles {...props} name={id} />
      ) : group.kind === "removal" ? (
        <RemovalChips {...props} />
      ) : isRadio ? (
        <RadioRows {...props} name={id} />
      ) : (
        <CounterRows {...props} />
      )}
    </div>
  );
}

/** Tamanhos lado a lado, com o preço cheio de cada um. */
function SizeTiles({
  group,
  chosen,
  basePriceCents,
  name,
  onChoose,
}: Props & { name: string }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(6.25rem,1fr))] gap-2">
      {group.options.map((option) => (
        <label
          key={option.id}
          className="flex min-h-19 cursor-pointer flex-col justify-between gap-1 rounded-2xl border border-input px-3.5 py-3 text-sm/tight transition-[background-color,border-color,color,scale] duration-240 hover:bg-muted active:scale-97 has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:pointer-events-none has-disabled:opacity-45"
        >
          <input
            type="radio"
            name={name}
            data-option={option.id}
            checked={quantityOf(chosen, option.id) > 0}
            disabled={!option.isAvailable}
            onChange={() => onChoose(option, 1)}
            className="sr-only"
          />
          <span className="font-semibold text-balance">{option.name}</span>
          <span className="tabular-nums">
            {option.isAvailable
              ? formatBRL(basePriceCents + option.priceCents)
              : "Acabou"}
          </span>
        </label>
      ))}
    </div>
  );
}

/** Uma escolha só, com nomes compridos: em linha, como na comanda. */
function RadioRows({
  group,
  chosen,
  name,
  onChoose,
}: Props & { name: string }) {
  const picked = group.options.find(({ id }) => quantityOf(chosen, id) > 0);

  return (
    <ul>
      {group.options.map((option) => (
        <RadioRow
          key={option.id}
          name={name}
          optionId={option.id}
          isChecked={option.id === picked?.id}
          isDisabled={!option.isAvailable}
          onSelect={() => onChoose(option, 1)}
        >
          <OptionLine option={option} />
        </RadioRow>
      ))}
      {group.minSelect === 0 && (
        // Rádio não desmarca com um segundo toque: precisa da saída.
        <RadioRow
          name={name}
          isChecked={!picked}
          onSelect={() => picked && onChoose(picked, 0)}
        >
          Não quero
        </RadioRow>
      )}
    </ul>
  );
}

type RadioRowProps = {
  name: string;
  /** Sem ela, é a saída: "Não quero". */
  optionId?: string;
  isChecked: boolean;
  isDisabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
};

function RadioRow({
  name,
  optionId,
  isChecked,
  isDisabled = false,
  onSelect,
  children,
}: RadioRowProps) {
  return (
    <li className="border-b border-dashed border-foreground/25 last:border-0">
      <label className="flex min-h-13 cursor-pointer items-center gap-3.5 has-disabled:pointer-events-none has-disabled:opacity-50">
        <input
          type="radio"
          name={name}
          data-option={optionId}
          checked={isChecked}
          disabled={isDisabled}
          onChange={onSelect}
          className="size-5.5 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-input transition-[border-width,border-color] duration-120 checked:border-[0.42rem] checked:border-primary focus-visible:outline-2 focus-visible:outline-offset-2"
        />
        <span className="flex-1">{children}</span>
      </label>
    </li>
  );
}

/** Várias escolhas, com quantidade. O "+" fica sempre no mesmo lugar. */
function CounterRows({ group, chosen, onChoose }: Props) {
  const room = group.maxSelect - countInGroup(group, chosen);

  return (
    <ul>
      {group.options.map((option) => {
        const quantity = quantityOf(chosen, option.id);
        const { id, name, isAvailable, maxQuantity } = option;
        return (
          <li
            key={id}
            data-on={quantity > 0 || undefined}
            className="flex min-h-15 items-center gap-3 max-[19rem]:flex-wrap max-[19rem]:justify-end max-[19rem]:gap-y-1 max-[19rem]:py-2 border-b border-dashed border-foreground/25 last:border-0 data-on:font-semibold"
          >
            <span className={`flex-1 max-[19rem]:basis-full ${isAvailable ? "" : "opacity-50"}`}>
              <OptionLine option={option} />
            </span>
            {quantity > 0 ? (
              <Stepper
                value={quantity}
                label={name}
                min={0}
                max={Math.min(maxQuantity, quantity + room)}
                onChange={(next) => onChoose(option, next)}
              />
            ) : (
              isAvailable && (
                <button
                  type="button"
                  aria-label={`Pôr ${name}`}
                  disabled={room === 0}
                  onClick={() => onChoose(option, 1)}
                  className="grid size-12.5 shrink-0 max-[19rem]:size-[max(44px,14vw)] cursor-pointer place-items-center rounded-full border border-input transition-[background-color,scale] duration-120 hover:bg-muted active:scale-90 disabled:pointer-events-none disabled:opacity-35"
                >
                  <Plus className="size-[1.15rem]" strokeWidth={2} />
                </button>
              )
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Tirar ingrediente é um toque só. */
function RemovalChips({ group, chosen, onChoose }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {group.options.map((option) => (
        <label
          key={option.id}
          className="group flex h-12 max-[19rem]:h-auto max-[19rem]:min-h-12 max-[19rem]:py-2 cursor-pointer items-center gap-2 rounded-full border border-input px-4.5 text-[0.95rem] font-semibold transition-[background-color,border-color,color,scale] duration-240 hover:bg-muted active:scale-97 has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:pointer-events-none has-disabled:opacity-45"
        >
          <input
            type="checkbox"
            data-option={option.id}
            checked={quantityOf(chosen, option.id) > 0}
            disabled={!option.isAvailable}
            onChange={(event) => onChoose(option, event.target.checked ? 1 : 0)}
            className="sr-only"
          />
          <Check
            className="hidden size-4 group-has-checked:block"
            strokeWidth={2.75}
          />
          {option.name}
        </label>
      ))}
    </div>
  );
}

function OptionLine({ option }: { option: ProductOption }) {
  const { name, priceCents, isAvailable } = option;
  if (isAvailable && priceCents === 0) return name;

  return (
    <LeaderLine
      label={<span>{name}</span>}
      value={isAvailable ? `+ ${formatBRL(priceCents)}` : "Acabou"}
    />
  );
}
