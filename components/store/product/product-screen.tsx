"use client";

import { ArrowLeft } from "lucide-react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { AddressReader } from "@/components/store/address-reader";
import { PaperEdge } from "@/components/store/paper-edge";
import { buttonVariants } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/input";
import { priceLine } from "@/lib/calculations/order-totals";
import { addToCart } from "@/lib/cart/add-to-cart";
import { cartStore } from "@/lib/cart/browser-cart";
import {
  findToEdit,
  itemKey,
  MAX_NOTE_LENGTH,
  replaceItem,
} from "@/lib/cart/cart";
import { toPricedLine, viewOptions } from "@/lib/cart/cart-lines";
import { viewPrice } from "@/lib/catalog/price-view";
import {
  initialSelection,
  keepAvailable,
  matchMarks,
  missingInGroup,
  quantityOf,
  setOptionQuantity,
} from "@/lib/catalog/selection";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import { announce } from "@/lib/utils/announce";
import { whenIdle } from "@/lib/utils/when-idle";
import type { CartItem } from "@/types/cart";
import type {
  Category,
  OptionGroup,
  Product,
  ProductOption,
} from "@/types/catalog";
import { OptionGroupField } from "./option-group-field";
import { OrderBar } from "./order-bar";
import styles from "./product-screen.module.css";

type Props = {
  product: Product;
  category: Pick<Category, "slug" | "name">;
  header: ReactNode;
  stage: ReactNode;
  /** Abre a comanda: preço, etiqueta e o que vem no combo. */
  intro: ReactNode;
};

type Draft = Omit<CartItem, "productId">;

/** Montando um item novo, acabou de pôr no carrinho, ou editando um de lá. */
type Mode = { name: "new" | "added" } | { name: "edit"; key: string };

const loadToss = () => import("@/components/animations/toss-ingredient");

/** Página do produto: o prato em cena e a comanda com as escolhas. */
export function ProductScreen({
  product,
  category,
  header,
  stage,
  intro,
}: Props) {
  const { id, name, sceneId, optionGroups, isAvailable } = product;
  const router = useRouter();
  const noteId = useId();
  const screen = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState(() => emptyDraft(optionGroups));
  const [mode, setMode] = useState<Mode>({ name: "new" });
  const [showsMissing, setShowsMissing] = useState(false);

  const totals = priceLine(
    toPricedLine(
      product,
      viewOptions(product, draft.options),
      draft.quantity,
    ),
  );

  function startOver() {
    setDraft(emptyDraft(optionGroups));
    setMode({ name: "new" });
    setShowsMissing(false);
  }

  // O Next guarda a página como estava. Depois de pedir, a próxima visita
  // começa do zero; quem saiu no meio encontra o que já tinha escolhido.
  const isDone = useRef(false);
  useLayoutEffect(
    () => () => {
      if (!isDone.current) return;
      isDone.current = false;
      setDraft(emptyDraft(optionGroups));
      setMode({ name: "new" });
    },
    [optionGroups],
  );

  // O navegador já aceita marcar e escrever antes de a página ficar pronta, e o React
  // não fica sabendo: a tela mostraria um tamanho, com o preço e o pedido de outro.
  const readEarlyChoices = useEffectEvent(() => {
    const fields = form.current;
    if (!fields) return;
    const marks = Array.from(
      fields.querySelectorAll<HTMLInputElement>("input[data-option]"),
      (input) => ({
        optionId: input.dataset.option ?? "",
        isMarked: input.checked,
      }),
    ).filter(
      ({ optionId, isMarked }) =>
        isMarked !== quantityOf(draft.options, optionId) > 0,
    );
    const note = fields.querySelector("textarea")?.value ?? draft.note;
    if (marks.length === 0 && note === draft.note) return;
    setDraft((current) => ({
      ...current,
      options: matchMarks(optionGroups, current.options, marks),
      note: note === draft.note ? current.note : note,
    }));
  });
  useLayoutEffect(() => readEarlyChoices(), []);

  useEffect(() => whenIdle(() => void loadToss()), []);

  function readAddress(address: URLSearchParams) {
    const item = findToEdit(cartStore.get(), address.get("item"), id);
    if (item) {
      setMode({ name: "edit", key: itemKey(item) });
      setDraft({
        options: keepAvailable(optionGroups, item.options),
        note: item.note,
        quantity: item.quantity,
      });
    } else if (mode.name === "edit") {
      startOver();
    }
  }

  function change(next: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...next }));
    // Mexeu depois de pedir: está montando mais um.
    if (mode.name === "added") {
      isDone.current = false;
      setMode({ name: "new" });
    }
  }

  function choose(group: OptionGroup, option: ProductOption, quantity: number) {
    const options = setOptionQuantity(
      group,
      draft.options,
      option.id,
      quantity,
    );
    const isMore =
      quantityOf(options, option.id) > quantityOf(draft.options, option.id);
    change({ options });
    // Marcar "sem tomate" tira do prato; marcar bacon põe.
    toss(option, isMore === (group.kind !== "removal") ? "in" : "out");
  }

  function toss({ image }: ProductOption, direction: "in" | "out") {
    const scene = screen.current;
    if (!image || !scene) return;
    if (prefersReducedMotion()) return;
    const { src, srcSet } = getImageProps({
      src: image.src,
      width: 128,
      height: Math.round((128 * image.height) / image.width),
      alt: "",
    }).props;
    void loadToss().then(({ tossIngredient }) =>
      tossIngredient(scene, { src, srcSet }, direction),
    );
  }

  /**
   * Só roda para o toque dado antes de a página ficar pronta: o React o guarda, em
   * vez de o navegador recarregar a página, e o entrega aqui. Depois disso, o
   * `preventDefault` do `submit` impede que a ação rode.
   */
  function submitEarlyTap() {
    // Quem tocou duas vezes com pressa quer um só. E, ao editar um item, o que se
    // via na hora do toque ainda não era ele.
    if (isDone.current || new URLSearchParams(location.search).has("item")) return;
    form.current?.requestSubmit();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const incomplete = optionGroups.find(
      (group) => missingInGroup(group, draft.options) > 0,
    );
    if (incomplete) {
      setShowsMissing(true);
      const field = form.querySelector<HTMLElement>(
        `[data-group="${CSS.escape(incomplete.id)}"]`,
      );
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({
        behavior: prefersReducedMotion() ? "instant" : "smooth",
        block: "start",
      });
      return;
    }

    const item = { ...draft, productId: id, note: draft.note.trim() };
    isDone.current = true;
    if (mode.name === "edit") {
      const { key } = mode;
      cartStore.update((cart) => replaceItem(cart, key, item));
      announce(`${name} foi alterado no carrinho`);
      router.push("/carrinho");
      return;
    }
    setMode({ name: "added" });
    addToCart(item, name, form);
  }

  return (
    <div
      ref={screen}
      data-product
      className={styles.screen}
      style={
        {
          ...sceneStyle(scenes[sceneId].palette),
          "--dish-scale": dishScale(optionGroups, draft),
        } as CSSProperties
      }
    >
      <AddressReader onRead={readAddress} />
      <div className={styles.header}>
        {header}
        <Link
          href={`/cardapio?categoria=${category.slug}`}
          className={buttonVariants({
            variant: "bare",
            size: "nav",
            className: "ml-1 sm:ml-5 lg:ml-9",
          })}
        >
          <ArrowLeft strokeWidth={1.75} />
          {category.name}
        </Link>
      </div>
      <div className={styles.stand}>{stage}</div>
      <div className={styles.ticket}>
        <PaperEdge side="top" className="text-background" />
        <div className={`${styles.paper} bg-background px-5 pt-5 sm:px-8`}>
          {intro}
          {isAvailable ? (
            <form ref={form} action={submitEarlyTap} onSubmit={submit}>
              {optionGroups.map((group) => (
                <OptionGroupField
                  key={group.id}
                  group={group}
                  chosen={draft.options}
                  basePriceCents={viewPrice(product).cents}
                  isIncomplete={showsMissing}
                  onChoose={(option, quantity) =>
                    choose(group, option, quantity)
                  }
                />
              ))}
              <div className="pt-7 pb-6">
                <div className="mb-3 flex items-baseline justify-between gap-4">
                  <label htmlFor={noteId} className="text-lg/snug font-bold">
                    Alguma observação?
                  </label>
                  <span
                    aria-hidden="true"
                    className="text-sm text-muted-foreground tabular-nums"
                  >
                    {draft.note.length > 0 &&
                      `${draft.note.length} de ${MAX_NOTE_LENGTH}`}
                  </span>
                </div>
                <textarea
                  id={noteId}
                  value={draft.note}
                  onChange={(event) => change({ note: event.target.value })}
                  // Com a caixa já em parte à vista, o navegador não rola no foco,
                  // e a barra de pedir fica por cima dela.
                  onFocus={(event) =>
                    event.currentTarget.scrollIntoView({ block: "nearest" })
                  }
                  maxLength={MAX_NOTE_LENGTH}
                  rows={2}
                  placeholder="A cozinha lê antes de preparar"
                  className={`${inputStyles} field-sizing-content min-h-20 resize-none py-3`}
                />
              </div>
              <OrderBar
                mode={mode.name}
                name={name}
                quantity={draft.quantity}
                totalCents={totals.totalCents}
                onQuantity={(quantity) => change({ quantity })}
              />
            </form>
          ) : (
            <div className="py-8">
              <p className="mb-5 text-pretty text-muted-foreground">
                Acabou por hoje. Veja o que mais tem em {category.name}.
              </p>
              <Link
                href={`/cardapio?categoria=${category.slug}&disponiveis=1`}
                className={buttonVariants({ size: "lg", className: "w-full" })}
              >
                Ver {category.name}
              </Link>
            </div>
          )}
        </div>
        <div className="hidden lg:block">
          <PaperEdge side="bottom" className="text-background" />
        </div>
      </div>
    </div>
  );
}

function prefersReducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function emptyDraft(groups: OptionGroup[]): Draft {
  return { options: initialSelection(groups), note: "", quantity: 1 };
}

/** O prato cresce com o tamanho: a escolha se vê antes de ler o preço. */
function dishScale(groups: OptionGroup[], { options }: Draft): number {
  const sizes = groups.find(({ kind }) => kind === "size")?.options ?? [];
  if (sizes.length < 2) return 1;
  const picked = sizes.findIndex(({ id }) => quantityOf(options, id) > 0);
  return 0.84 + (0.16 * Math.max(0, picked)) / (sizes.length - 1);
}
