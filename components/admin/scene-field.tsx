"use client";

import { Check } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { CopperPot } from "@/components/brand/copper-pot";
import { FieldNote, useFieldIds } from "@/components/ui/field-frame";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { sceneIds, scenes, type SceneId } from "@/lib/scenes/scenes";

/** O tacho com a comida, na parede e no piso da cena. Só enfeite. */
export function ScenePot({
  sceneId,
  className = "",
}: {
  sceneId: SceneId;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      style={sceneStyle(scenes[sceneId].palette)}
      className={`flex aspect-640/430 items-end overflow-hidden bg-[linear-gradient(var(--scene-backdrop)_70%,var(--scene-stage)_70%)] p-[4%] ${className}`}
    >
      <CopperPot className="size-full" />
    </span>
  );
}

type Props = {
  label: string;
  hint?: ReactNode;
  error?: string;
  value: SceneId;
  onValueChange: (sceneId: SceneId) => void;
  /** Vai para o rádio marcado: é nele que o erro põe o foco. */
  ref?: Ref<HTMLInputElement>;
  onBlur?: () => void;
  className?: string;
};

/** A cena escolhida pela imagem dela, em um grupo de rádio. */
export function SceneField({
  label,
  hint,
  error,
  value,
  onValueChange,
  ref,
  onBlur,
  className,
}: Props) {
  // O nome é de cada campo: a tela que o Next esconde guarda o dela.
  const { id, noteId, describedBy } = useFieldIds({ hint, error });

  return (
    <fieldset
      aria-describedby={describedBy}
      className={`min-w-0 ${className ?? ""}`}
    >
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-2">
        {sceneIds.map((sceneId) => {
          const { name, goodFor } = scenes[sceneId];
          const isChecked = sceneId === value;

          return (
            // O escolhido ganha borda grossa e o selo, e não só outra cor.
            <label
              key={sceneId}
              className="relative flex cursor-pointer flex-col overflow-hidden rounded-lg border border-input bg-card has-checked:border-foreground has-checked:shadow-[0_0_0_2px_var(--foreground)] has-focus-visible:outline-2 has-focus-visible:outline-offset-4"
            >
              <input
                ref={isChecked ? ref : undefined}
                type="radio"
                name={id}
                value={sceneId}
                checked={isChecked}
                onChange={() => onValueChange(sceneId)}
                onBlur={onBlur}
                className="peer sr-only"
              />
              <ScenePot sceneId={sceneId} />
              <span className="absolute top-1.5 right-1.5 hidden size-7 place-items-center rounded-full border-2 border-card bg-foreground text-background peer-checked:grid">
                <Check
                  className="size-4"
                  strokeWidth={3}
                  aria-hidden="true"
                />
              </span>
              <span className="px-2 py-1.5 wrap-anywhere">
                <span className="block leading-snug font-semibold">{name}</span>{" "}
                <span className="block text-sm/snug text-pretty text-muted-foreground">
                  {goodFor}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <FieldNote id={noteId} hint={hint} error={error} />
    </fieldset>
  );
}
