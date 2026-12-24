import { MessageCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

type Props = {
  href: string;
  /** `sceneOutline` sobre um palco; `outline` no papel. */
  variant?: "outline" | "sceneOutline";
};

/** Abre a conversa com o restaurante em outra aba. */
export function WhatsAppLink({ href, variant = "outline" }: Props) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className={buttonVariants({ variant, size: "lg" })}
    >
      <MessageCircle aria-hidden="true" strokeWidth={1.75} />
      Chamar no WhatsApp
      <span className="sr-only"> (abre em outra aba)</span>
    </a>
  );
}
