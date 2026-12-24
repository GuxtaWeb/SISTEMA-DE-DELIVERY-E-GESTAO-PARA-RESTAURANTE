"use client";

import { ArrowDown, ArrowUp, Check, GripVertical } from "lucide-react";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { announce } from "@/lib/utils/announce";
import {
  autoScrollSpeed,
  dropIndex,
  keyIndex,
  moveItem,
  rowShifts,
  type Row,
} from "@/lib/utils/reorder";
import wrap from "@/components/ui/wrap.module.css";
import styles from "./sortable-list.module.css";

type Props<Item> = {
  items: readonly Item[];
  getId: (item: Item) => string;
  getLabel: (item: Item) => string;
  /** O nome da lista para o leitor de tela. */
  label: string;
  /** Só ao soltar, e só se a ordem mudou. O pai já deve mostrar a nova. */
  onReorder: (ids: string[]) => void;
  renderItem: (item: Item) => ReactNode;
  isDisabled?: boolean;
};

/** Pego pela alça sem arrastar: espera as setas ou "Subir" e "Descer". */
type Held = { id: string; from: number; to: number };

type Drag = {
  id: string;
  pointerId: number;
  startY: number;
  y: number;
  /** Vazio até o dedo andar: antes disso é um toque. */
  moved: null | {
    from: number;
    to: number;
    rows: Row[];
    nodes: HTMLElement[];
    scroller: Element;
    startScroll: number;
    frame: number;
    onEscape: (event: globalThis.KeyboardEvent) => void;
  };
};

/** Quanto o dedo anda antes de o toque virar arraste. */
const SLACK = 6;

function scrollerOf(element: HTMLElement): Element {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
  }
  return document.scrollingElement!;
}

export function SortableList<Item>({
  items,
  getId,
  getLabel,
  label,
  onReorder,
  renderItem,
  isDisabled,
}: Props<Item>) {
  const uid = useId();
  const list = useRef<HTMLUListElement>(null);
  const nodes = useRef(new Map<string, HTMLLIElement>());
  const drag = useRef<Drag | null>(null);
  const heldRef = useRef<Held | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const wasDragged = useRef(false);
  const [held, setHeldState] = useState<Held | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const ids = items.map(getId);
  const signature = ids.join(" ");

  const isCurrent = held !== null && ids[held.from] === held.id;
  const shown = isCurrent ? moveItem(items, held.from, held.to) : items;

  function setHeld(next: Held | null) {
    heldRef.current = next;
    setHeldState(next);
  }

  const nameAt = (id: string) =>
    getLabel(items.find((item) => getId(item) === id)!);
  const place = (index: number) => `posição ${index + 1} de ${items.length}`;

  function commit(from: number, to: number) {
    if (from !== to) onReorder(moveItem(ids, from, to));
  }

  /* Pegar sem arrastar. */

  function grab(id: string) {
    const from = ids.indexOf(id);
    setHeld({ id, from, to: from });
    announce(`${nameAt(id)} pego, ${place(from)}.`);
  }

  function move(to: number) {
    const current = heldRef.current;
    if (!current || to < 0 || to >= items.length || to === current.to) return;
    lastFocus.current = document.activeElement as HTMLElement;
    setHeld({ ...current, to });
    announce(`${nameAt(current.id)}, ${place(to)}.`);
  }

  function drop() {
    const current = heldRef.current;
    if (!current) return;
    setHeld(null);
    announce(`${nameAt(current.id)} solto, ${place(current.to)}.`);
    commit(current.from, current.to);
  }

  const handleOf = (id: string) =>
    nodes.current.get(id)?.querySelector("button") ?? null;

  function cancel() {
    const current = heldRef.current;
    if (!current) return;
    // A alça, e não quem tem o foco: "Subir" e "Descer" somem com o gesto.
    lastFocus.current = handleOf(current.id);
    lastFocus.current?.focus({ preventScroll: true });
    setHeld(null);
    announce(
      `Movimento cancelado. ${nameAt(current.id)} voltou, ${place(current.from)}.`,
    );
  }

  /* Arrastar. */

  function measure(current: Drag) {
    const rows: Row[] = [];
    const found = ids.map((id) => nodes.current.get(id)!);
    for (const node of found) {
      const { top, height } = node.getBoundingClientRect();
      rows.push({ top, height });
    }
    const from = ids.indexOf(current.id);
    const scroller = scrollerOf(list.current!);
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      endDrag(false);
    };
    window.addEventListener("keydown", onEscape, true);
    list.current!.dataset.dragging = "";
    current.moved = {
      from,
      to: from,
      rows,
      nodes: found,
      scroller,
      startScroll: scroller.scrollTop,
      frame: requestAnimationFrame(tick),
      onEscape,
    };
    setDraggedId(current.id);
    announce(`${nameAt(current.id)} pego, ${place(from)}.`);
  }

  function follow() {
    const current = drag.current;
    const moved = current?.moved;
    if (!current || !moved) return;
    const offset =
      current.y -
      current.startY +
      moved.scroller.scrollTop -
      moved.startScroll;
    const to = dropIndex(moved.rows, moved.from, offset);
    if (to !== moved.to) {
      moved.to = to;
      announce(`${nameAt(current.id)}, ${place(to)}.`);
    }
    const shifts = rowShifts(moved.rows, moved.from, to);
    // translate, e não transform: a transição é só das que abrem espaço.
    moved.nodes.forEach((node, i) => {
      node.style.translate = `0 ${i === moved.from ? offset : shifts[i]}px`;
    });
    moved.nodes[moved.from].style.transition = "none";
  }

  function tick() {
    const current = drag.current;
    const moved = current?.moved;
    if (!current || !moved) return;
    const { scroller } = moved;
    const box =
      scroller === document.scrollingElement
        ? { top: 0, bottom: window.innerHeight }
        : scroller.getBoundingClientRect();
    // A barra de salvar cobre o pé: a borda que vale é a de cima dela.
    const bar = list.current?.closest("form")?.querySelector("[data-save-bar]");
    const bottom = Math.min(
      box.bottom,
      bar?.getBoundingClientRect().top ?? box.bottom,
    );
    const speed = autoScrollSpeed(current.y, box.top, bottom);
    if (speed) scroller.scrollTop += speed;
    follow();
    moved.frame = requestAnimationFrame(tick);
  }

  function endDrag(shouldKeep: boolean) {
    const current = drag.current;
    drag.current = null;
    const moved = current?.moved;
    if (!current || !moved) return;
    wasDragged.current = true;
    cancelAnimationFrame(moved.frame);
    window.removeEventListener("keydown", moved.onEscape, true);
    // Sem a transição antes: a lista nova já está no lugar certo.
    delete list.current?.dataset.dragging;
    for (const node of moved.nodes) {
      node.style.translate = "";
      node.style.transition = "";
    }
    setDraggedId(null);
    if (!shouldKeep) {
      announce(`Movimento cancelado, ${place(moved.from)}.`);
      return;
    }
    announce(`${nameAt(current.id)} solto, ${place(moved.to)}.`);
    commit(moved.from, moved.to);
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>, id: string) {
    wasDragged.current = false;
    if (isDisabled || drag.current || event.button !== 0) return;
    if (!event.isPrimary) return;
    // Evita selecionar texto; o foco, que iria junto, é dado à mão.
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id,
      pointerId: event.pointerId,
      startY: event.clientY,
      y: event.clientY,
      moved: null,
    };
  }

  function pointerMove(event: PointerEvent) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    current.y = event.clientY;
    if (!current.moved) {
      if (Math.abs(current.y - current.startY) < SLACK) return;
      // Arrastar quem estava pego recomeça da ordem de verdade, no próximo passo.
      if (heldRef.current) return setHeld(null);
      measure(current);
    }
    follow();
  }

  function pointerEnd(event: PointerEvent, shouldKeep: boolean) {
    if (drag.current?.pointerId !== event.pointerId) return;
    endDrag(shouldKeep);
  }

  function keyDown(event: KeyboardEvent) {
    const current = heldRef.current;
    if (!current) return;
    if (event.key === "Escape") {
      // Para um diálogo em volta não fechar junto.
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }
    const to = keyIndex(event.key, current.to, items.length);
    if (to === null) return;
    event.preventDefault();
    move(to);
  }

  const isControl = (element: Element | null, key: string) =>
    element?.closest("[data-sortable]")?.getAttribute("data-sortable") === key;

  /** Saiu da alça e dos botões dela: solta onde está. */
  function blur(key: string, id: string) {
    setTimeout(() => {
      if (heldRef.current?.id !== id) return;
      if (!isControl(document.activeElement, key)) drop();
    });
  }

  // A lista mudada por fora, travada ou escondida desfaz o gesto em curso.
  useLayoutEffect(
    () => () => {
      endDrag(false);
      drag.current = null;
      if (heldRef.current) {
        heldRef.current = null;
        setHeldState(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só refs e setters
    [signature, isDisabled],
  );

  // Mudar a linha de lugar no DOM tira o foco de quem estava nela.
  const heldAt = held?.to;
  useLayoutEffect(() => {
    const last = lastFocus.current;
    // Vale para este passo só, mesmo sem ninguém pego (cancelamento): guardado,
    // puxaria o foco para trás no próximo pegar.
    lastFocus.current = null;
    if (last?.isConnected && document.activeElement !== last) {
      last.focus({ preventScroll: true });
    }
    const current = heldRef.current;
    if (current) {
      nodes.current.get(current.id)?.scrollIntoView({ block: "nearest" });
    }
  }, [heldAt]);

  return (
    <>
      <p id={`${uid}-ajuda`} hidden>
        Arraste, ou aperte para pegar e use as setas. Aperte de novo para soltar,
        Esc para cancelar.
      </p>
      <ul ref={list} aria-label={label} className={styles.list}>
        {shown.map((item, index) => {
          const id = getId(item);
          const name = getLabel(item);
          const key = `${uid}-${id}`;
          const isHeld = isCurrent && held.id === id;

          return (
            <li
              key={id}
              ref={(node) => {
                if (node) nodes.current.set(id, node);
                return () => {
                  nodes.current.delete(id);
                };
              }}
              data-held={isHeld || draggedId === id || undefined}
              className={styles.item}
            >
              <div className="flex items-stretch gap-1">
                <button
                  type="button"
                  data-sortable={key}
                  className={styles.handle}
                  aria-label={`Reordenar ${name}`}
                  aria-describedby={`${uid}-ajuda`}
                  aria-pressed={isHeld || draggedId === id}
                  aria-disabled={isDisabled || undefined}
                  onPointerDown={(event) => pointerDown(event, id)}
                  onPointerMove={pointerMove}
                  onPointerUp={(event) => pointerEnd(event, true)}
                  onPointerCancel={(event) => pointerEnd(event, false)}
                  onLostPointerCapture={(event) => pointerEnd(event, false)}
                  onContextMenu={(event) => event.preventDefault()}
                  onClick={(event) => {
                    // O clique que fecha um arraste não pega a linha. O do
                    // teclado (detail zero) nunca é esse.
                    if (wasDragged.current && event.detail > 0) return;
                    if (isDisabled) return;
                    event.currentTarget.focus({ preventScroll: true });
                    if (heldRef.current?.id === id) drop();
                    else if (!heldRef.current) grab(id);
                  }}
                  onKeyDown={keyDown}
                  onBlur={() => isHeld && blur(key, id)}
                >
                  <GripVertical
                    className="size-5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
                <div className="min-w-0 flex-1 py-2 pr-2">
                  {renderItem(item)}
                </div>
              </div>
              {isHeld && (
                <div
                  role="group"
                  aria-label={`Mover ${name}`}
                  data-sortable={key}
                  className="flex flex-wrap gap-2 border-t p-2"
                  // O foco fica onde está: no iPhone, o toque o soltaria.
                  onMouseDown={(event) => event.preventDefault()}
                  onKeyDown={keyDown}
                  onBlur={() => blur(key, id)}
                >
                  <Button
                    variant="outline"
                    size="lg"
                    className={`${wrap.button} aria-disabled:opacity-40`}
                    aria-disabled={index === 0 || undefined}
                    onClick={() => move(index - 1)}
                  >
                    <ArrowUp strokeWidth={1.75} aria-hidden="true" />
                    Subir
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className={`${wrap.button} aria-disabled:opacity-40`}
                    aria-disabled={index === items.length - 1 || undefined}
                    onClick={() => move(index + 1)}
                  >
                    <ArrowDown strokeWidth={1.75} aria-hidden="true" />
                    Descer
                  </Button>
                  <Button
                    size="lg"
                    className={wrap.button}
                    onClick={() => {
                      handleOf(id)?.focus({ preventScroll: true });
                      drop();
                    }}
                  >
                    <Check strokeWidth={1.75} aria-hidden="true" />
                    Pronto
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
