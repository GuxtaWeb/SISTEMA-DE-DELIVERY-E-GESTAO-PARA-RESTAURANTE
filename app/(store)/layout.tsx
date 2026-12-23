import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { BrokenImages } from "@/components/store/broken-images";
import { CartDrawerSlot } from "@/components/store/cart/cart-drawer-slot";
import { DemoNotice } from "@/components/store/demo-notice";
import { brand } from "@/config/brand";
import { fontVariables } from "@/config/fonts";
import { siteUrl } from "@/config/site";
import { scenes } from "@/lib/scenes/scenes";
import { ANNOUNCER_ID } from "@/lib/utils/announce";
import { getRestaurant } from "@/services/restaurant";
import "../globals.css";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.description,
  openGraph: { siteName: brand.name, locale: "pt_BR", type: "website" },
  // Com a marca provisória, o Google não deve guardar nada.
  robots: brand.isProvisional ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = {
  themeColor: scenes.brasa.palette.stage,
};

/** Raiz da loja. O painel tem a dele em app/admin (Fase 3). */
export default async function StoreLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { isDemo, delivery, acceptsPickup } = await getRestaurant();

  return (
    <html lang="pt-BR" data-theme="salao" className={fontVariables}>
      <body
        className="antialiased"
        style={{ "--notice": isDemo ? "2rem" : "0rem" } as CSSProperties}
      >
        {isDemo && <DemoNotice />}
        <noscript>
          <p className="bg-accent px-4 py-3 text-center text-sm font-semibold text-accent-foreground">
            Para montar o pedido, ative o JavaScript do navegador.
          </p>
        </noscript>
        {children}
        <CartDrawerSlot fulfillment={{ delivery, acceptsPickup }} />
        <BrokenImages />
        <p id={ANNOUNCER_ID} aria-live="polite" className="sr-only" />
      </body>
    </html>
  );
}
