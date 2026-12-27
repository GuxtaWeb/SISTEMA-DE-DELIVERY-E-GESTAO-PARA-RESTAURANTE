import type { Metadata, Viewport } from "next";
import { unstable_rethrow } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { BrandProvider } from "@/components/brand/brand-context";
import { BrokenImages } from "@/components/store/broken-images";
import { CartDrawerSlot } from "@/components/store/cart/cart-drawer-slot";
import { DemoNotice } from "@/components/store/demo-notice";
import { StoreNavProvider } from "@/components/store/store-nav-context";
import { fontVariables } from "@/config/fonts";
import { isListed, siteUrl } from "@/config/site";
import { plainNav, storeNav, type StoreNav } from "@/lib/catalog/store-nav";
import { scenes } from "@/lib/scenes/scenes";
import { ANNOUNCER_ID } from "@/lib/utils/announce";
import { getCatalog } from "@/services/catalog";
import { getBrand, getRestaurant } from "@/services/restaurant";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { name, description } = await getBrand();
  return {
    metadataBase: siteUrl,
    title: { default: name, template: `%s · ${name}` },
    description,
    openGraph: { siteName: name, locale: "pt_BR", type: "website" },
    robots: isListed() ? undefined : { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: scenes.brasa.palette.stage,
};

/** Raiz da loja. O painel tem a dele em app/admin (Fase 3). */
export default async function StoreLayout({
  children,
}: {
  children: ReactNode;
}) {
  // O menu lê a loja também: as duas leituras são a mesma, guardada.
  const [{ isDemo, delivery, acceptsPickup }, storeBrand, nav] =
    await Promise.all([getRestaurant(), getBrand(), readNav()]);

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
        <BrandProvider brand={storeBrand}>
          <StoreNavProvider nav={nav}>
            {children}
            <CartDrawerSlot fulfillment={{ delivery, acceptsPickup }} />
          </StoreNavProvider>
        </BrandProvider>
        <BrokenImages />
        <p id={ANNOUNCER_ID} aria-live="polite" className="sr-only" />
      </body>
    </html>
  );
}

/** Sem o cardápio, quem acompanha um pedido ainda vê a tela dele. */
async function readNav(): Promise<StoreNav> {
  const fulfillment = await getRestaurant();
  try {
    return storeNav(await getCatalog(), fulfillment);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Não foi possível montar o menu da loja.", error);
    return plainNav(fulfillment);
  }
}
