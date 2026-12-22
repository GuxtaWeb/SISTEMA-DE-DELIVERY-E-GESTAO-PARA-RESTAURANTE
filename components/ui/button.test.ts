import { cn } from "cn";
import { expect, test } from "vitest";
import { buttonVariants } from "./button";

const VARIANTS = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "scene",
] as const;

test.each(VARIANTS)("variante %s: nenhuma classe anula outra", (variant) => {
  const classes = buttonVariants({ variant });
  // cn descarta as classes vencidas; sem conflito, devolve o texto igual.
  expect(cn(classes)).toBe(classes);
});

test("o foco do teclado aparece", () => {
  // No Tailwind 4, outline-none desliga também o focus-visible:outline-2.
  expect(buttonVariants().split(" ")).not.toContain("outline-none");
});
