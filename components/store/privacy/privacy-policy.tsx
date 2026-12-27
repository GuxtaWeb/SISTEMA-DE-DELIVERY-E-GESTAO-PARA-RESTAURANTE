import type { ReactNode } from "react";
import { WhatsAppLink } from "@/components/store/order/whatsapp-link";
import { whatsappUrl } from "@/lib/utils/phone";
import type { Restaurant } from "@/types/restaurant";

type Props = {
  restaurant: Pick<Restaurant, "name" | "phone" | "whatsapp">;
  /** O dia da aprovação, "AAAA-MM-DD". Null: rascunho. */
  approvedOn: string | null;
};

/**
 * Só o que o sistema faz. Mudou o que a loja coleta, guarda, mostra ou manda a
 * outra empresa: mude aqui na mesma entrega, e o texto volta a ser rascunho.
 */
export function PrivacyPolicy({ restaurant, approvedOn }: Props) {
  const { name, phone, whatsapp } = restaurant;
  const chat = whatsappUrl(whatsapp);

  return (
    <div className="mt-3 max-w-[65ch] text-pretty wrap-anywhere">
      {approvedOn ? (
        <p className="text-muted-foreground">
          Aprovada pelo restaurante em{" "}
          {approvedOn.split("-").reverse().join("/")}.
        </p>
      ) : (
        <p className="rounded-lg bg-accent p-4 font-semibold text-accent-foreground">
          Rascunho. O restaurante ainda não aprovou este texto, e ele pode
          mudar.
        </p>
      )}
      <p className="mt-4">
        Aqui está o que a loja {name} guarda quando você faz um pedido, para
        quê, e como pedir para apagar.
      </p>

      <Section title="O que guardamos">
        <p>Do seu pedido:</p>
        <List>
          <li>seu nome e telefone;</li>
          <li>
            na entrega, o endereço: CEP, rua, número, bairro e, se você
            escrever, complemento e referência;
          </li>
          <li>
            os itens, as observações que você escreve, os valores e o horário;
          </li>
          <li>
            a forma de pagamento, o troco pedido e se o restaurante já marcou
            como pago. O pagamento não passa pela loja: ela não pede nem guarda
            número de cartão.
          </li>
        </List>
        <p>
          Quando você envia o pedido, usamos o endereço de internet (IP) do seu
          aparelho para contar as tentativas. O IP não vai para o nosso banco de
          dados: guardamos só um código feito a partir dele.
        </p>
      </Section>

      <Section title="O que fica no seu aparelho">
        <List>
          <li>o carrinho, com as observações dos itens;</li>
          <li>o CEP que você informou;</li>
          <li>
            um código do pedido que está sendo enviado, para ele não sair duas
            vezes se a internet cair;
          </li>
          <li>
            ao repetir um pedido, o código dele, até você fechar a aba.
          </li>
        </List>
        <p>
          Para apagar, limpe os dados deste site no seu navegador. A loja não
          usa cookies para quem compra, nem ferramentas de anúncio ou de medir
          visitas.
        </p>
      </Section>

      <Section title="Para que usamos">
        <List>
          <li>
            nome, telefone e endereço: preparar e entregar o pedido, e falar com
            você sobre ele;
          </li>
          <li>
            os pedidos anteriores: o restaurante vê o que cada cliente já pediu
            e quanto gastou;
          </li>
          <li>
            itens e valores: controlar as vendas e as contas do restaurante;
          </li>
          <li>
            o código feito a partir do IP: impedir uma enxurrada de pedidos
            falsos.
          </li>
        </List>
      </Section>

      <Section title="Quem vê">
        <List>
          <li>
            O restaurante, em um painel com senha. Só quem administra a loja
            entra.
          </li>
          <li>
            Quem tiver o link do seu pedido. A página mostra os itens, as
            observações, os valores, o andamento e, na entrega, o bairro. Não
            mostra nome, telefone, rua nem número.
          </li>
          <li>
            As empresas que mantêm a loja no ar: a Vercel, onde o site funciona,
            e a Supabase, onde ficam o banco de dados e as fotos. Como em
            qualquer site, elas recebem o IP de quem acessa.
          </li>
        </List>
        <p>
          Se você chamar o restaurante no WhatsApp, a conversa segue as regras
          do WhatsApp, e não as desta página.
        </p>
      </Section>

      <Section title="Por quanto tempo">
        <List>
          <li>
            Nome, telefone, endereço e observações ficam guardados até você
            pedir para apagar. Eles não são apagados sozinhos.
          </li>
          <li>
            O código feito a partir do IP vale por um dia. Depois disso, é
            apagado na próxima vez que o sistema contar uma tentativa.
          </li>
        </List>
      </Section>

      <Section title="Como pedir para apagar">
        <p>
          Fale com o restaurante e diga o telefone que você usou no pedido.
        </p>
        {phone || chat ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {phone && (
              <a
                href={`tel:${phone.replace(/\D/g, "")}`}
                className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4"
              >
                {phone}
              </a>
            )}
            {chat && <WhatsAppLink href={chat} />}
          </div>
        ) : (
          <p className="font-semibold">
            O contato aparece aqui quando o restaurante informar o dele.
          </p>
        )}
        <p>
          São apagados seu nome, telefone, endereços e as observações dos
          pedidos. Os pedidos continuam nas contas do restaurante, com itens,
          valores e datas, sem dizer de quem eram. Não dá para desfazer.
        </p>
        <p>
          Se houver um pedido em andamento, é preciso esperar ele ser concluído
          ou cancelado. Se você fizer outro pedido depois, os dados dele são
          guardados de novo.
        </p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 font-display text-2xl/tight">{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-muted-foreground">
      {children}
    </ul>
  );
}
