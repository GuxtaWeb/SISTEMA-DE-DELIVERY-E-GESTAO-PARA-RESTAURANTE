import Link from "next/link";
import { storeLinks } from "@/config/navigation";
import { nameLines } from "@/lib/brand/name-lines";
import { hasDelivery } from "@/lib/calculations/delivery";
import { titleWidth } from "@/lib/scenes/title-width";
import { whatsappUrl } from "@/lib/utils/phone";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { CSSProperties } from "react";
import type { Category } from "@/types/catalog";
import type { Restaurant } from "@/types/restaurant";
import { FooterLogo, FooterSymbol } from "./footer-brand";
import { WhatsAppLink } from "./order/whatsapp-link";
import { PaperEdge } from "./paper-edge";
import { StoreStatus } from "./store-status";

type Props = { restaurant: Restaurant; categories: Category[] };

export function SiteFooter({ restaurant, categories }: Props) {
  const { name, phone, whatsapp, address, operation, delivery } = restaurant;
  const lines = nameLines(name, { fits: 9 });
  const chat = whatsappUrl(whatsapp);

  return (
    <footer
      className="bg-scene-stage text-scene-ink"
      style={sceneStyle(scenes.brasa.palette)}
    >
      <PaperEdge side="top" className="text-scene-stage" />
      <div className="section grid grid-cols-2 gap-x-6 gap-y-10 pt-16 pb-12 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <FooterLogo />
          <p className="font-display text-2xl/tight text-balance">
            A fome não avisa.{" "}
            {hasDelivery(delivery) ? "A gente entrega." : "A gente cozinha."}
          </p>
          <div className="mt-4 text-scene-muted">
            <StoreStatus operation={operation} />
          </div>
          {phone || address || chat ? (
            <address className="mt-4 text-scene-muted not-italic">
              {address && <p>{address}</p>}
              {phone && (
                <a
                  href={`tel:${phone.replace(/\D/g, "")}`}
                  className="inline-flex min-h-12 items-center underline underline-offset-4"
                >
                  {phone}
                </a>
              )}
              {chat && (
                <p className="mt-2 text-scene-ink">
                  <WhatsAppLink href={chat} variant="sceneOutline" />
                </p>
              )}
            </address>
          ) : (
            <p className="mt-4 max-w-[34ch] text-scene-muted">
              Telefone e endereço aparecem aqui quando o restaurante informar os
              dele.
            </p>
          )}
        </div>
        <FooterLinks title="Loja" links={storeLinks} />
        {categories.length > 0 && (
          <FooterLinks
            title="Cardápio"
            links={categories.map(({ slug, name }) => ({
              href: `/cardapio?categoria=${slug}`,
              label: name,
            }))}
          />
        )}
      </div>
      <div
        aria-hidden="true"
        className="@container flex items-end justify-center overflow-hidden px-[4cqw]"
      >
        <p
          className={`${/[gjpqyçşșţț,;]/i.test(lines.at(-1) ?? "") ? "" : "-mb-[0.16em]"} flex items-center gap-[0.16em] font-display text-[calc(76cqw/var(--name))] leading-[1.05] whitespace-nowrap text-scene-backdrop`}
          style={
            {
              // O nome ocupa a largura toda, seja qual for o tamanho dele.
              "--name": (Math.max(...lines.map(titleWidth)) + 1.1).toFixed(2),
            } as CSSProperties
          }
        >
          <FooterSymbol />
          <span>
            {lines.map((line, index) => (
              <span key={index} className="block">
                {line}
              </span>
            ))}
          </span>
        </p>
      </div>
    </footer>
  );
}

function FooterLinks({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-1 font-semibold text-scene-accent">{title}</h2>
      <ul>
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex min-h-12 min-w-12 items-center underline-offset-4 hover:underline"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
