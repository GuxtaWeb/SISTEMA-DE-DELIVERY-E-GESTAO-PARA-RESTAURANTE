/*
 * Como mostrar um logotipo de qualquer cor sobre qualquer fundo. Com fundo
 * próprio, aparece como é; com transparência, vai sobre uma placa fixa, a que
 * der mais contraste com o que está pintado.
 */

export const PLATES = { light: "#FFFBF3", dark: "#2A1A12" } as const;

export type Plate = keyof typeof PLATES;

/** Frações do quadro: onde está o que foi pintado. */
export type Crop = { left: number; top: number; width: number; height: number };

export type LogoLook = { plate: Plate | null; crop: Crop | null };

/** Quatro bytes por ponto: vermelho, verde, azul e opacidade. */
type Pixels = { data: Uint8Array; width: number; height: number };

/** Abaixo disto é sombra ou resto do recorte. */
const PAINTED = 24;
/** Até esta parte transparente (cantos redondos), o fundo é do logotipo. */
const OWN_BACKGROUND = 0.05;
/** Margem menor que isto não vale o recorte. */
const WORTH_CROPPING = 0.9;
/** O pior caso, sem contar as bordas suavizadas. */
const WORST = 0.1;

const linear = (byte: number) => {
  const value = byte / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = (red: number, green: number, blue: number) =>
  0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);

const plateLuminance = (hex: string) => {
  const [red, green, blue] = hex
    .slice(1)
    .match(/../g)!
    .map((channel) => parseInt(channel, 16));
  return luminance(red, green, blue);
};

const contrast = (a: number, b: number) =>
  (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Null: não há nada pintado. */
export function analyzeLogo({ data, width, height }: Pixels): LogoLook | null {
  const painted: { light: number; weight: number }[] = [];
  let seeThrough = 0;
  let [left, top, right, bottom] = [width, height, -1, -1];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const alpha = data[at + 3];
      if (alpha < 250) seeThrough++;
      if (alpha < PAINTED) continue;
      const light = luminance(data[at], data[at + 1], data[at + 2]);
      painted.push({ light, weight: alpha / 255 });
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }

  if (!painted.length) return null;
  if (seeThrough / (width * height) <= OWN_BACKGROUND) {
    return { plate: null, crop: null };
  }

  const box = {
    left: left / width,
    top: top / height,
    width: (right - left + 1) / width,
    height: (bottom - top + 1) / height,
  };
  return {
    plate: choosePlate(painted),
    crop: box.width * box.height < WORTH_CROPPING ? box : null,
  };
}

function choosePlate(painted: { light: number; weight: number }[]): Plate {
  const total = painted.reduce((sum, { weight }) => sum + weight, 0);
  const score = (plate: Plate) => {
    const background = plateLuminance(PLATES[plate]);
    const ratios = painted
      .map(({ light, weight }) => ({
        ratio: contrast(light, background),
        weight,
      }))
      .sort((a, b) => a.ratio - b.ratio);
    let seen = 0;
    const worst = ratios.find(({ weight }) => {
      seen += weight;
      return seen >= total * WORST;
    });
    return (worst ?? ratios[0]).ratio;
  };
  return score("light") >= score("dark") ? "light" : "dark";
}

/** Largura sobre altura do que aparece, já recortado. */
export function logoRatio({
  width,
  height,
  crop,
}: {
  width: number;
  height: number;
  crop: Crop | null;
}): number {
  return (width * (crop?.width ?? 1)) / (height * (crop?.height ?? 1));
}

/** Mais largo que isto, o logotipo entra sozinho, sem o nome do lado. */
export const WIDE = 1.6;
