import type { SceneId } from "@/lib/scenes/scenes";
import type { Picture } from "@/types/catalog";

/**
 * O centro da peça a partir do centro do palco, a largura e o giro em graus.
 * Um palco deitado tem 1440 unidades de largura; um em pé, 640. O tamanho de
 * cada unidade na tela está em opening.module.css.
 */
export type Place = readonly [
  x: number,
  y: number,
  width: number,
  turn?: number,
];

export type LoosePiece = {
  picture: Picture;
  wide: Place;
  /** Sem lugar no palco em pé, a peça não aparece nele. */
  tall?: Place;
};

export type Act = {
  id: string;
  /** A palavra gigante atrás do hambúrguer. */
  word: string;
  sceneId: SceneId;
  burger: {
    alt: string;
    picture: Picture;
    /** Só a luz que o fogo joga nele, na mesma moldura. */
    firelight: Picture;
    wide: Place;
    tall: Place;
  };
  pieces: LoosePiece[];
  /** Bem perto de quem olha, já fora de foco. */
  corners: { bottomLeft: Picture; topRight: Picture };
};

const picture = (name: string, width: number, height: number): Picture => ({
  src: `/images/opening/${name}.webp`,
  width,
  height,
});

const loose = {
  tomate: picture("peca-tomate", 360, 378),
  queijo: picture("peca-queijo", 360, 383),
  picles: picture("peca-picles", 360, 395),
  cebola: picture("peca-cebola", 360, 342),
  alface: picture("peca-alface", 360, 537),
  bacon: picture("peca-bacon", 360, 208),
  manjericao: picture("peca-manjericao", 360, 343),
};

const close = {
  tomate: picture("peca-tomate-perto", 300, 311),
  queijo: picture("peca-queijo-perto", 300, 314),
  picles: picture("peca-picles-perto", 300, 322),
  cebola: picture("peca-cebola-perto", 300, 289),
  alface: picture("peca-alface-perto", 300, 411),
  bacon: picture("peca-bacon-perto", 300, 205),
  manjericao: picture("peca-manjericao-perto", 300, 289),
};

/**
 * Os quatro atos da abertura. São de demonstração: para pôr as fotos do
 * restaurante, troque os arquivos e os nomes aqui; o resto se ajusta.
 */
export const acts: Act[] = [
  {
    id: "duplo",
    word: "Duplo",
    sceneId: "brasa",
    burger: {
      alt: "Hambúrguer duplo com queijo, alface, tomate e cebola-roxa",
      picture: picture("duplo", 1080, 1017),
      firelight: picture("duplo-fogo", 420, 395),
      wide: [0, 73, 540],
      tall: [0, 76, 548],
    },
    pieces: [
      { picture: loose.tomate, wide: [-372, -196, 118, -12], tall: [-248, -150, 104, -12] },
      { picture: loose.queijo, wide: [378, -158, 128, 10], tall: [252, -138, 106, 10] },
      { picture: loose.picles, wide: [-448, 96, 132, -18], tall: [-266, 204, 98, -18] },
      { picture: loose.cebola, wide: [566, 60, 138, 14], tall: [268, 188, 104, 14] },
      { picture: loose.alface, wide: [404, 220, 104, 24] },
    ],
    corners: { bottomLeft: close.tomate, topRight: close.cebola },
  },
  {
    id: "bacon",
    word: "Bacon",
    sceneId: "acai",
    burger: {
      alt: "Hambúrguer com bacon crocante, queijo derretido e alface",
      picture: picture("bacon", 1080, 883),
      firelight: picture("bacon-fogo", 420, 343),
      wide: [0, 92, 572],
      tall: [0, 82, 572],
    },
    pieces: [
      { picture: loose.bacon, wide: [-384, -178, 158, -24], tall: [-236, -140, 138, -24] },
      { picture: loose.queijo, wide: [386, -172, 124, 16], tall: [256, -146, 102, 16] },
      { picture: loose.cebola, wide: [-470, 104, 134, 8], tall: [-270, 214, 98, 8] },
      { picture: loose.bacon, wide: [566, 48, 164, 22], tall: [262, 212, 134, 22] },
      { picture: loose.tomate, wide: [416, 226, 112, -14] },
    ],
    corners: { bottomLeft: close.bacon, topRight: close.queijo },
  },
  {
    id: "horta",
    word: "Horta",
    sceneId: "couve",
    burger: {
      alt: "Hambúrguer vegetal com alface, tomate e molho",
      picture: picture("horta", 1080, 909),
      firelight: picture("horta-fogo", 420, 354),
      wide: [0, 86, 564],
      tall: [0, 80, 564],
    },
    pieces: [
      { picture: loose.alface, wide: [-376, -176, 112, -18], tall: [-252, -138, 92, -18] },
      { picture: loose.tomate, wide: [372, -168, 122, 12], tall: [252, -146, 102, 12] },
      { picture: loose.manjericao, wide: [-466, 98, 142, -10], tall: [-264, 208, 110, -10] },
      { picture: loose.picles, wide: [570, 56, 132, 18], tall: [268, 200, 100, 18] },
      { picture: loose.cebola, wide: [408, 226, 116, -16] },
    ],
    corners: { bottomLeft: close.manjericao, topRight: close.tomate },
  },
  {
    id: "combo",
    word: "Combo",
    sceneId: "mare",
    burger: {
      alt: "Combo com hambúrguer duplo, batata frita e limonada",
      picture: picture("combo", 1360, 861),
      firelight: picture("combo-fogo", 420, 266),
      wide: [0, 82, 772],
      tall: [0, 96, 636],
    },
    pieces: [
      { picture: loose.queijo, wide: [-470, -186, 122, -14], tall: [-248, -140, 102, -14] },
      { picture: loose.picles, wide: [474, -190, 118, 12], tall: [252, -152, 96, 12] },
      { picture: loose.tomate, wide: [-560, 92, 134, -10], tall: [-258, 244, 100, -10] },
      { picture: loose.alface, wide: [588, 66, 112, 20], tall: [262, 236, 92, 20] },
      { picture: loose.manjericao, wide: [512, 236, 112, -22] },
    ],
    corners: { bottomLeft: close.alface, topRight: close.picles },
  },
];
