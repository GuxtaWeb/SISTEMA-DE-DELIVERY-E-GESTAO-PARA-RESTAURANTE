import type { ComponentProps } from "react";

/** A aparência de todo campo de texto, de uma ou de várias linhas. */
export const inputStyles =
  "w-full min-w-0 rounded-lg border border-input bg-card px-4 text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-destructive";

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${inputStyles} h-12 ${className}`} {...props} />;
}
