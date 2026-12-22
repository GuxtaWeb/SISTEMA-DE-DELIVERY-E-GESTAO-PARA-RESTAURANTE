"use client";

import { useEffect } from "react";
import { scenes } from "@/lib/scenes/scenes";

type Props = { error: unknown; retry: () => void };

const { stage, ink, muted, accent, accentInk } = scenes.brasa.palette;

/**
 * Último recurso, quando o próprio layout falha. O Next.js não carrega o
 * globals.css aqui, então os estilos vão na própria página.
 */
export default function GlobalError({ error, retry }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: "100svh",
          display: "grid",
          placeContent: "center",
          justifyItems: "center",
          gap: "1rem",
          padding: "1.5rem",
          boxSizing: "border-box",
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
          background: stage,
          color: ink,
        }}
      >
        <title>Isso não saiu como devia</title>
        <h1 style={{ margin: 0, fontSize: "2rem", lineHeight: 1.1 }}>
          Isso não saiu como devia
        </h1>
        <p style={{ margin: 0, color: muted }}>
          Tente de novo. Se continuar, volte daqui a pouco.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            minHeight: "3rem",
            padding: "0 1.75rem",
            border: 0,
            borderRadius: "999px",
            font: "inherit",
            fontWeight: 600,
            background: accent,
            color: accentInk,
            cursor: "pointer",
          }}
        >
          Tentar de novo
        </button>
      </body>
    </html>
  );
}
