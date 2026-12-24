import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { fontVariables } from "@/config/fonts";
import { siteUrl } from "@/config/site";
import { getBrand } from "@/services/restaurant";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const title = `Painel ${(await getBrand()).name}`;
  return {
    metadataBase: siteUrl,
    title: { default: title, template: `%s · ${title}` },
    // Fixo: o painel fica fora da busca mesmo quando a marca deixar de ser
    // provisória. O robots.ts não o bloqueia: bloqueado, o buscador não leria isto.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  // O inox no alto da bancada (steel-counter.module.css).
  themeColor: "#eef1f2",
  // Com o notch, o inox vai até a borda; a tela recua o conteúdo.
  viewportFit: "cover",
};

/** Raiz do painel, separada da loja: sem cabeçalho, carrinho ou aviso dela. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    // A folga de rolagem de globals.css é das barras da loja.
    <html
      lang="pt-BR"
      data-theme="cozinha"
      className={`${fontVariables} scroll-py-4`}
    >
      <body className="antialiased">{children}</body>
    </html>
  );
}
