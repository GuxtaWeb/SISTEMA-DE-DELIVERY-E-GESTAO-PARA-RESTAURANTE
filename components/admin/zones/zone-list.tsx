"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { startTransition, useId, useOptimistic, useState } from "react";
import { SortableList } from "@/components/admin/sortable-list";
import { buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import wrap from "@/components/ui/wrap.module.css";
import {
  setZoneActive,
  sortZones,
} from "@/app/admin/(painel)/configuracoes/regioes/actions";
import { findZoneOverlaps } from "@/lib/calculations/zone-overlaps";
import { orderByIds } from "@/lib/panel/categories";
import { failedChange, trySave } from "@/lib/panel/save";
import { applyMask } from "@/lib/utils/apply-mask";
import { maskCep } from "@/lib/utils/masks";
import type { DeliveryArea, DeliveryZone } from "@/types/restaurant";
import { ZoneOverlaps } from "./zone-overlaps-notice";
import { quoteText, zoneSummary } from "./zone-text";

const LIST = "/admin/configuracoes/regioes";

type Row = DeliveryZone & { isSaving?: boolean };

type Change = { ids: string[] } | { id: string; isActive: boolean };

function change(rows: Row[], next: Change): Row[] {
  if ("ids" in next) return orderByIds(rows, next.ids);
  return rows.map((row) =>
    row.id === next.id
      ? { ...row, isActive: next.isActive, isSaving: true }
      : row,
  );
}

export function NewZoneLink({ label }: { label: string }) {
  return (
    <Link
      href={`${LIST}/nova`}
      className={buttonVariants({ size: "lg", className: wrap.button })}
    >
      <Plus strokeWidth={1.75} aria-hidden="true" />
      {label}
    </Link>
  );
}

export function ZoneList({
  area,
  acceptsPickup,
}: {
  area: DeliveryArea;
  acceptsPickup: boolean;
}) {
  // Muda na hora; quando a ação termina, vale o que veio do servidor.
  const [rows, apply] = useOptimistic<Row[], Change>(area.zones, change);

  function reorder(ids: string[]) {
    startTransition(async () => {
      apply({ ids });
      const result = await trySave(() => sortZones(ids));
      if (!result.ok) {
        notify.failed(failedChange("A ordem não foi salva.", result.error), {
          onRetry: () => reorder(ids),
        });
      }
    });
  }

  function setActive(id: string, name: string, isActive: boolean) {
    startTransition(async () => {
      apply({ id, isActive });
      const result = await trySave(() => setZoneActive(id, isActive));
      if (!result.ok) {
        notify.failed(failedChange(`${name} não mudou.`, result.error), {
          onRetry: () => setActive(id, name, isActive),
        });
      }
    });
  }

  if (rows.length === 0) {
    return (
      <div className="mx-auto max-w-sm px-5 py-16 text-center">
        <p className="text-lg font-semibold text-balance">
          Nenhuma região ainda.
        </p>
        <p className="mt-1 mb-5 text-pretty text-muted-foreground">
          {acceptsPickup
            ? "Sem região ativa, a loja só aceita retirada."
            : "Sem região ativa e com a retirada desligada, a loja não recebe pedidos."}{" "}
          Crie a primeira com os bairros ou CEPs que você atende.
        </p>
        <NewZoneLink label="Criar a primeira região" />
      </div>
    );
  }

  const isNameIgnored =
    area.cityCepRanges.length === 0 &&
    rows.some((zone) => zone.neighborhoods.length > 0);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 p-[min(0.75rem,4vw)]">
      {isNameIgnored && (
        <p className="rounded-lg border border-input bg-card p-4 text-pretty">
          Os bairros só valem depois que você informar os CEPs da cidade.{" "}
          <Link
            href="/admin/configuracoes/entrega"
            className="inline-flex min-h-11 items-center rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
          >
            Informar os CEPs
          </Link>
        </p>
      )}
      {!rows.some((zone) => zone.isActive) && (
        <p className="rounded-lg border border-input bg-card p-4 font-semibold text-pretty">
          {acceptsPickup
            ? "Nenhuma região está ativa: a loja só aceita retirada."
            : "Nenhuma região está ativa e a retirada está desligada: a loja não recebe pedidos."}
        </p>
      )}
      <CepTester area={{ ...area, zones: rows }} />
      <ZoneOverlaps overlaps={findZoneOverlaps(rows)} zones={rows} />
      <p className="text-pretty text-muted-foreground">
        Quando duas regiões empatam, vale a que vem antes na lista.
      </p>
      <SortableList
        label="Regiões de entrega"
        items={rows}
        getId={(row) => row.id}
        getLabel={(row) => row.name}
        onReorder={reorder}
        renderItem={(row) => (
          <ZoneRow
            zone={row}
            area={area}
            onActiveChange={(isActive) => setActive(row.id, row.name, isActive)}
          />
        )}
      />
    </div>
  );
}

function ZoneRow({
  zone,
  area,
  onActiveChange,
}: {
  zone: Row;
  area: DeliveryArea;
  onActiveChange: (isActive: boolean) => void;
}) {
  const nameId = useId();

  return (
    // O grupo diz de qual região é a chave.
    <div role="group" aria-labelledby={nameId}>
      <Link
        href={`${LIST}/${zone.id}`}
        className="flex min-h-11 flex-col justify-center rounded-md wrap-anywhere focus-visible:outline-2"
      >
        <span
          id={nameId}
          className="block font-semibold underline underline-offset-4"
        >
          {zone.name}
        </span>{" "}
        <span className="block text-sm text-muted-foreground">
          {zoneSummary(zone, area)}
        </span>
      </Link>
      <Switch
        label="Entrega nesta região"
        checked={zone.isActive}
        isSaving={zone.isSaving}
        onCheckedChange={onActiveChange}
        className="mt-1"
      />
    </div>
  );
}

/** Sem formulário: o CEP não é enviado nem vai ao endereço. */
function CepTester({ area }: { area: DeliveryArea }) {
  const [cep, setCep] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-lg border bg-card p-[min(1rem,5vw)]"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        Testar um CEP
      </h2>
      <Field
        label="CEP"
        inputMode="numeric"
        autoComplete="off"
        value={cep}
        onChange={(event) => {
          applyMask(event.target, maskCep);
          setCep(event.target.value);
        }}
      />
      <Field
        label="Bairro (opcional)"
        hint="Só decide quando o CEP é da cidade e nenhuma região tem a faixa dele."
        autoComplete="off"
        value={neighborhood}
        onChange={(event) => setNeighborhood(event.target.value)}
      />
      <p
        aria-live="polite"
        className="font-semibold wrap-anywhere empty:hidden"
      >
        {quoteText(area, cep, neighborhood)}
      </p>
    </section>
  );
}
