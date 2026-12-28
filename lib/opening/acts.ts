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
  tomate: picture("peca-tomate", 360, 253),
  queijo: picture("peca-queijo", 360, 337),
  cebola: picture("peca-cebola", 360, 138),
  alface: picture("peca-alface", 360, 215),
  bacon: picture("peca-bacon", 360, 137),
};

const close = {
  tomate: picture("peca-tomate-perto", 300, 233),
  queijo: picture("peca-queijo-perto", 300, 286),
  cebola: picture("peca-cebola-perto", 300, 161),
  alface: picture("peca-alface-perto", 300, 209),
  bacon: picture("peca-bacon-perto", 300, 161),
};

/**
 * Os quatro atos da abertura. São de demonstração, com fotos de banco de
 * imagens (autores em docs/identidade-visual.md). Para pôr as do restaurante, troque os arquivos e os nomes aqui; o resto se ajusta.
 */
export const acts: Act[] = [
  {
    id: "duplo",
    word: "Duplo",
    sceneId: "brasa",
    burger: {
      alt: "Hambúrguer duplo com queijo derretido, molho e picles",
      picture: picture("duplo", 960, 717),
      firelight: picture("duplo-fogo", 300, 224),
      wide: [0, 96, 620],
      tall: [0, 100, 590],
    },
    pieces: [
      { picture: loose.tomate, wide: [-392, -186, 132, -12], tall: [-248, -160, 112, -12] },
      { picture: loose.queijo, wide: [392, -168, 112, 10], tall: [256, -158, 92, 10] },
      { picture: loose.bacon, wide: [-480, 96, 190, -18], tall: [-256, 236, 140, -18] },
      { picture: loose.cebola, wide: [560, 60, 168, 14], tall: [256, 230, 128, 14] },
      { picture: loose.alface, wide: [430, 226, 150, 16] },
    ],
    corners: { bottomLeft: close.tomate, topRight: close.cebola },
  },
  {
    id: "bacon",
    word: "Bacon",
    sceneId: "acai",
    burger: {
      alt: "Hambúrguer com bacon, queijo, tomate, cebola e alface",
      picture: picture("bacon", 1080, 845),
      firelight: picture("bacon-fogo", 420, 329),
      wide: [0, 92, 600],
      tall: [0, 94, 580],
    },
    pieces: [
      { picture: loose.bacon, wide: [-396, -178, 194, -24], tall: [-240, -162, 146, -24] },
      { picture: loose.queijo, wide: [398, -172, 110, 16], tall: [256, -160, 90, 16] },
      { picture: loose.cebola, wide: [-480, 104, 166, 8], tall: [-258, 238, 124, 8] },
      { picture: loose.bacon, wide: [566, 48, 200, 22], tall: [254, 236, 144, 22] },
      { picture: loose.tomate, wide: [440, 226, 124, -14] },
    ],
    corners: { bottomLeft: close.bacon, topRight: close.queijo },
  },
  {
    id: "black",
    word: "Black",
    sceneId: "couve",
    burger: {
      alt: "Hambúrguer no pão preto com gergelim, bacon, queijo, picles e cebola",
      picture: picture("black", 1080, 794),
      firelight: picture("black-fogo", 420, 309),
      wide: [0, 98, 620],
      tall: [0, 103, 590],
    },
    pieces: [
      { picture: loose.alface, wide: [-394, -176, 156, -14], tall: [-248, -162, 124, -14] },
      { picture: loose.tomate, wide: [392, -172, 130, 12], tall: [252, -160, 108, 12] },
      { picture: loose.queijo, wide: [-484, 98, 116, -16], tall: [-262, 238, 88, -16] },
      { picture: loose.cebola, wide: [566, 56, 168, 18], tall: [256, 236, 126, 18] },
      { picture: loose.bacon, wide: [436, 226, 176, -16] },
    ],
    corners: { bottomLeft: close.alface, topRight: close.tomate },
  },
  {
    id: "combo",
    word: "Combo",
    sceneId: "mare",
    burger: {
      alt: "Hambúrguer de frango crocante com ovo e alface, ao lado de uma cesta de batata frita",
      picture: picture("combo", 1200, 1104),
      firelight: picture("combo-fogo", 420, 386),
      wide: [0, 68, 562],
      tall: [0, 62, 552],
    },
    pieces: [
      { picture: loose.queijo, wide: [-410, -180, 112, -14], tall: [-250, -166, 90, -14] },
      { picture: loose.cebola, wide: [440, -190, 162, 12], tall: [252, -230, 122, 12] },
      { picture: loose.tomate, wide: [-492, 92, 136, -10], tall: [-262, 172, 100, -10] },
      { picture: loose.alface, wide: [556, 66, 154, 16], tall: [264, 176, 112, 16] },
      { picture: loose.bacon, wide: [458, 232, 176, -20] },
    ],
    corners: { bottomLeft: close.alface, topRight: close.queijo },
  },
];
