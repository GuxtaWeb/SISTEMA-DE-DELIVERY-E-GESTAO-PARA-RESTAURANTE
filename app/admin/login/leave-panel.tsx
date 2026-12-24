"use client";

import { useEffect } from "react";
import { leaveIfPanelWasHere } from "@/lib/utils/panel-exit";

/**
 * Quem perde a sessão numa troca de página chega aqui com o painel escondido
 * no documento. Roda ao montar e sempre que a entrada volta a aparecer, depois
 * de o painel ter limpado os efeitos dele.
 */
export function LeavePanel() {
  useEffect(leaveIfPanelWasHere, []);
  return null;
}
