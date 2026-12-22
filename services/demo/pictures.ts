import type { Picture } from "@/types/catalog";

/*
 * Ilustrações em 3D feitas para a demonstração. As medidas são as dos
 * arquivos. Dão lugar às fotos do restaurante quando elas chegarem.
 */
const picture = (path: string, width: number, height: number): Picture => ({
  src: `/images/${path}.webp`,
  width,
  height,
});

export const dishes = {
  "x-tacho": picture("products/x-tacho", 1080, 1014),
  "pizza-de-calabresa": picture("products/pizza-de-calabresa", 1038, 797),
  "cheesecake-de-goiabada": picture("products/cheesecake-de-goiabada", 756, 787),
  "acai-na-tigela": picture("products/acai-na-tigela", 986, 699),
  "x-bacon": picture("products/x-bacon", 691, 559),
  "burger-da-horta": picture("products/burger-da-horta", 677, 565),
  coxinha: picture("products/coxinha", 720, 502),
  "batata-frita": picture("products/batata-frita", 615, 689),
  "tigela-da-horta": picture("products/tigela-da-horta", 669, 468),
  "caixa-de-brigadeiros": picture("products/caixa-de-brigadeiros", 648, 591),
  "pudim-de-leite": picture("products/pudim-de-leite", 720, 449),
  "limonada-suica": picture("products/limonada-suica", 405, 706),
  "suco-de-maracuja": picture("products/suco-de-maracuja", 344, 706),
  "vitamina-de-acai": picture("products/vitamina-de-acai", 368, 706),
  "combo-x-tacho": picture("products/combo-x-tacho", 1000, 620),
  "noite-de-pizza": picture("products/noite-de-pizza", 1000, 587),
};

export const ingredients = {
  tomate: picture("ingredients/tomate", 380, 400),
  alface: picture("ingredients/alface", 262, 400),
  cebola: picture("ingredients/cebola", 400, 379),
  queijo: picture("ingredients/queijo", 374, 400),
  picles: picture("ingredients/picles", 353, 390),
  bacon: picture("ingredients/bacon", 400, 219),
  manjericao: picture("ingredients/manjericao", 335, 318),
  calabresa: picture("ingredients/calabresa", 400, 387),
  azeitona: picture("ingredients/azeitona", 356, 339),
  cereja: picture("ingredients/cereja", 391, 383),
  mussarela: picture("ingredients/mussarela", 395, 355),
  goiaba: picture("ingredients/goiaba", 371, 383),
  goiabada: picture("ingredients/goiabada", 400, 358),
  biscoito: picture("ingredients/biscoito", 400, 388),
  hortela: picture("ingredients/hortela", 329, 392),
  morango: picture("ingredients/morango", 365, 354),
  banana: picture("ingredients/banana", 364, 396),
  mirtilo: picture("ingredients/mirtilo", 395, 393),
  granola: picture("ingredients/granola", 400, 318),
};

export const particles = {
  semente: picture("particles/semente", 72, 64),
  farelo: picture("particles/farelo", 72, 57),
  erva: picture("particles/erva", 72, 48),
  "gota-goiaba": picture("particles/gota-goiaba", 62, 72),
  "gota-acai": picture("particles/gota-acai", 62, 72),
};
