import { MessageCircle } from "lucide-react";

/** Abre a conversa com o restaurante em outra aba. */
export function WhatsAppLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="inline-flex min-h-12 items-center gap-2 font-semibold underline underline-offset-4"
    >
      <MessageCircle aria-hidden="true" className="size-5" strokeWidth={1.75} />
      Chamar no WhatsApp
      <span className="sr-only"> (abre em outra aba)</span>
    </a>
  );
}
