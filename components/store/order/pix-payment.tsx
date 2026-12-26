import { formatBRL } from "@/lib/calculations/money";
import type { PublicOrder } from "@/types/order";
import { whatsappUrl } from "@/lib/utils/phone";
import { CopyCode } from "./copy-code";
import { PhoneLink } from "./phone-link";
import { WhatsAppLink } from "./whatsapp-link";

type Props = {
  order: PublicOrder;
  /** Null quando não há como montar o copia e cola. */
  code: string | null;
  phone: string | null;
  whatsapp: string | null;
};

/** O Pix por pagar. Nada aqui pode parecer que o pagamento já foi confirmado. */
export function PixPayment({ order, code, phone, whatsapp }: Props) {
  const chat = whatsappUrl(whatsapp);
  const { pix, totalCents } = order;

  return (
    <section className="rounded-[1.75rem] border bg-secondary p-5 max-[19rem]:p-[5vw] sm:p-6">
      <h2 className="font-display text-xl/tight text-balance">
        {code ? "Pague com Pix" : "Combine o Pix com o restaurante"}
      </h2>
      <p className="mt-2 font-display text-3xl/tight tabular-nums max-[19rem]:text-[8.4vw] max-[19rem]:wrap-anywhere">
        {formatBRL(totalCents)}
      </p>
      {pix && code ? (
        <>
          <ol className="mt-4 list-decimal space-y-1 pl-5">
            <li>Copie o código abaixo.</li>
            <li>No app do seu banco, escolha Pix copia e cola.</li>
            <li>O restaurante confirma o recebimento, e esta página muda.</li>
          </ol>
          <p className="mt-4 mb-4 wrap-anywhere">
            Confira no app quem recebe: <strong>{pix.name}</strong>
          </p>
          <CopyCode key={code} code={code} />
          <p className="mt-3 text-sm text-muted-foreground">
            Copiar o código ainda não é pagar. Se você já pagou, não pague de
            novo: falta só o restaurante confirmar o recebimento.
          </p>
        </>
      ) : (
        <>
          <p className="mt-3">
            Não temos um código para este pedido. Peça a chave ao restaurante;
            ele ainda precisa confirmar o recebimento.
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4">
            {phone && <PhoneLink phone={phone} />}
            {chat && <WhatsAppLink href={chat} />}
          </div>
        </>
      )}
    </section>
  );
}
