import { BrandMark } from "@/components/brand/brand-mark";
import { Logo } from "@/components/brand/logo";
import { brand } from "@/config/brand";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import { BoardSection } from "./board-section";

const SIZES = ["size-4", "size-6", "size-10", "size-16"];
/** O quadro mostra a marca de reserva, a de config/brand.ts. */
const reserve = { ...brand, logo: null };

export function BrandSection() {
  return (
    <BoardSection
      title="Marca"
      text={
        brand.isProvisional
          ? `"${brand.name}" é um nome provisório: muda em config/brand.ts assim que o restaurante informar o dele. O símbolo é o tacho visto de cima.`
          : "O símbolo é o tacho visto de cima."
      }
    >
      <div className="grid gap-4 md:grid-cols-3">
        <div
          className="grid h-64 place-items-center rounded-2xl bg-scene-stage text-scene-ink"
          style={sceneStyle(scenes.brasa.palette)}
        >
          <Logo brand={reserve} className="text-5xl" />
        </div>
        <div className="grid h-64 place-items-center rounded-2xl border">
          <Logo brand={reserve} className="text-5xl" />
        </div>
        <div className="flex h-64 items-center justify-center gap-7 rounded-2xl bg-secondary">
          {SIZES.map((size) => (
            <BrandMark key={size} className={size} />
          ))}
        </div>
      </div>
    </BoardSection>
  );
}
