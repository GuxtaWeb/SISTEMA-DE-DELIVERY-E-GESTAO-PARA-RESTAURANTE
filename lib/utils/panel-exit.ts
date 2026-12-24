/*
 * Tirar o painel da memória. A troca de página do Next guarda a tela anterior,
 * escondida, no mesmo documento: nomes e endereços só somem com um documento
 * novo. Sem nada do painel aqui: a entrada também importa este módulo.
 */

let wasPanelHere = false;

/** O painel foi montado neste documento. */
export function markPanel() {
  wasPanelHere = true;
}

/** Navegação inteira até a entrada. */
export function goToLogin() {
  // Se o navegador trouxer este documento de volta, ele começa de novo.
  window.addEventListener("pageshow", (event) => {
    if ((event as PageTransitionEvent).persisted) window.location.reload();
  });
  window.location.replace("/admin/login");
}

/** Na entrada. O documento novo não tem a marca: não há laço. */
export function leaveIfPanelWasHere() {
  if (wasPanelHere) goToLogin();
}
