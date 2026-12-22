import { brand } from "@/config/brand";
import { BrandMark } from "./brand-mark";

/** O tamanho da letra define o do conjunto. */
export function Logo({ className = "text-2xl" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-[0.4em] font-display leading-none ${className}`}
    >
      <BrandMark className="size-[1.7em]" />
      {brand.name}
    </span>
  );
}
