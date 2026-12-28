/**
 * Os programas que rodam na placa de vídeo. As medidas são em "alturas de
 * labareda" (`uUnit` pixels), com o chão no pé do palco.
 */

/** Um triângulo só, que cobre a tela inteira. */
export const FULL_SCREEN = `
attribute vec2 aCorner;
void main() { gl_Position = vec4(aCorner, 0.0, 1.0); }
`;

/**
 * Desenhado uma vez, numa textura que se repete sem emenda. As labaredas só
 * leem dela: sai muito mais barato do que calcular o ruído a cada quadro.
 * R e G: quatro oitavas. B e A: uma oitava, para os movimentos largos.
 */
export const NOISE = `
precision highp float;
uniform float uSize;

float hash(vec2 cell, float seed) {
  vec3 q = fract(vec3(cell.xyx) * 0.1031 + seed * 0.137);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float corner(vec2 cell, vec2 toPoint, float period, float seed) {
  float turn = 6.2831853 * hash(mod(cell, period), seed);
  return dot(vec2(cos(turn), sin(turn)), toPoint);
}

float gradientNoise(vec2 p, float period, float seed) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(corner(i, f, period, seed),
        corner(i + vec2(1.0, 0.0), f - vec2(1.0, 0.0), period, seed), u.x),
    mix(corner(i + vec2(0.0, 1.0), f - vec2(0.0, 1.0), period, seed),
        corner(i + vec2(1.0, 1.0), f - vec2(1.0, 1.0), period, seed), u.x),
    u.y);
}

float layered(vec2 uv, float seed) {
  float sum = 0.0;
  float size = 0.62;
  float period = 8.0;
  for (int i = 0; i < 4; i++) {
    sum += size * gradientNoise(uv * period, period, seed + float(i) * 7.0);
    size *= 0.52;
    period *= 2.0;
  }
  return clamp(0.5 + sum * 0.82, 0.0, 1.0);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  gl_FragColor = vec4(
    layered(uv, 1.0),
    layered(uv, 41.0),
    clamp(0.5 + gradientNoise(uv * 8.0, 8.0, 83.0) * 0.78, 0.0, 1.0),
    clamp(0.5 + gradientNoise(uv * 8.0, 8.0, 97.0) * 0.78, 0.0, 1.0));
}
`;

const FLAME_KIT = `
precision highp float;
uniform sampler2D uNoise;
uniform vec2 uSize;
uniform float uUnit;
uniform float uTime;
uniform float uSurge;

float rough(vec2 p) { return texture2D(uNoise, p * 0.125).r; }
float torn(vec2 p) { return texture2D(uNoise, p * 0.125).g; }
float slow(vec2 p) { return texture2D(uNoise, p * 0.125).b; }
float quick(vec2 p) { return texture2D(uNoise, p * 0.125).a; }

/* Luz de brasa: quanto mais forte, mais clara ela fica no filme. */
vec3 heat(float c) {
  return vec3(1.0, 0.27, 0.035) * 3.4 * pow(c, 1.9)
       + vec3(0.6, 0.75, 0.22) * 2.1 * pow(c, 5.0);
}

/* Uma fileira de labaredas: quente no pé, rasgada na ponta. */
float row(vec2 p, float t, float seed, float tall, float grain) {
  float lean = rough(vec2(p.x * 1.1 + seed, p.y * 1.3 - t * 1.1)) - 0.5;
  p.x += lean * (0.08 + p.y * 0.86);
  float crowd = slow(vec2(p.x * 1.9 + seed * 3.7, t * 0.5 + seed));
  float lick = quick(vec2(p.x * 4.6 - seed, t * 1.25 - p.y * 1.2));
  float reach = tall * (0.16 + 0.80 * crowd + 0.46 * lick);
  vec2 rise = vec2(p.x * 3.1 * grain + seed, p.y * 1.45 * grain - t * 1.9);
  float roll = rough(rise);
  float tear = torn(rise * vec2(2.0, 1.5) + vec2(roll * 1.6, -t * 1.1));
  float up = p.y / reach;
  float body = 1.0 - up - (tear - 0.38) * (0.55 + 1.75 * up);
  float thread = rough(vec2(p.x * 9.0 * grain - seed, p.y * 1.7 - t * 2.6));
  return clamp(body, 0.0, 1.0) * smoothstep(1.8, 0.9, up)
       * mix(0.62, 1.22, smoothstep(0.25, 0.75, thread));
}

/* No pé e nas laterais o fogo esfria: o texto se lê e o olho vai ao centro. */
float cool(vec2 pixel) {
  float side = min(pixel.x, uSize.x - pixel.x) / uUnit;
  return mix(0.50, 1.0, smoothstep(0.0, 0.30, pixel.y / uUnit))
       * mix(0.80, 1.0, smoothstep(0.0, 0.30, side));
}

vec3 develop(vec3 light) { return 1.0 - exp(-light * 1.55); }
`;

/** Atrás do hambúrguer: duas fileiras altas e a fumaça acesa por elas. */
export const BACK_FLAMES = `${FLAME_KIT}
void main() {
  vec2 p = (gl_FragCoord.xy - vec2(0.5 * uSize.x, 0.0)) / uUnit;
  p.y += 0.10;
  float t = uTime;
  float power = cool(gl_FragCoord.xy);
  float far = row(p, t * 0.8, 3.1, 0.98 + uSurge * 0.55, 0.8);
  float near = row(p + vec2(0.7, 0.0), t, 11.7, 0.70 + uSurge * 0.50, 1.25);
  vec3 light = heat(smoothstep(0.0, 0.94, far) * 0.80 * power)
             + heat(smoothstep(0.0, 0.80, near) * 1.02 * power);
  float haze = rough(vec2(p.x * 0.8 + 5.0, p.y * 0.7 - t * 0.35));
  float lit = exp(-p.y * (2.1 - uSurge * 0.8)) * smoothstep(0.30, 0.85, haze);
  light += vec3(0.34, 0.085, 0.018) * lit * (0.7 + uSurge);
  vec3 color = develop(light);
  gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)));
}
`;

/** Na frente de tudo: labaredas baixas, perto da câmera e fora de foco. */
export const FRONT_FLAMES = `${FLAME_KIT}
void main() {
  vec2 p = (gl_FragCoord.xy - vec2(0.5 * uSize.x, 0.0)) / uUnit;
  p.y += 0.12;
  float body = row(p * 0.82 + vec2(2.3, 0.0), uTime * 0.9, 23.9,
                   0.30 + uSurge * 0.42, 0.62);
  // Diante do hambúrguer elas baixam, para não encobrir o pão.
  body *= mix(0.45, 1.0, smoothstep(0.15, 0.60, abs(p.x)));
  vec3 color = develop(heat(body * 0.86 * cool(gl_FragCoord.xy)));
  gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)) * 0.7);
}
`;

/**
 * A borda da cortina em chamas. `uSide` diz de que lado ficou o que já foi
 * descoberto: o fogo arrasta a cauda para lá e corta seco do outro.
 */
export const BURNING_EDGE = `${FLAME_KIT}
uniform float uEdge;
uniform float uEdgeHeat;
uniform float uSide;
void main() {
  vec2 p = gl_FragCoord.xy / uUnit;
  float x = (p.x - uEdge * uSize.x / uUnit) * uSide;
  float t = uTime;
  float wave = rough(vec2(x * 1.4, p.y * 1.7 - t * 2.4));
  float curl = torn(vec2(x * 3.6 + wave, p.y * 2.6 - t * 3.8));
  // A frente das chamas anda sempre adiante do corte, que é reto e feio.
  float away = x + wave * 0.20 + curl * 0.10 - 0.02;
  float burn = away > 0.0 ? exp(-max(away - 0.09, 0.0) * 6.5) : exp(away * 34.0);
  float thread = rough(vec2(x * 7.0 + curl, p.y * 1.5 - t * 4.2));
  burn *= 0.52 + 0.34 * curl + 0.34 * thread;
  vec3 color = develop(heat(clamp(burn, 0.0, 1.0)) * 1.25 * uEdgeHeat);
  gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)));
}
`;

/**
 * As faíscas não guardam estado: a posição sai do tempo e de quatro números
 * sorteados. Poucas ficam grandes e desfocadas, como as que passam rente à
 * lente.
 */
export const SPARKS_VERTEX = `
precision highp float;
attribute vec4 aSeed;
uniform vec2 uSize;
uniform float uUnit;
uniform float uTime;
uniform float uSurge;
varying vec2 vWay;
varying float vSize;
varying float vHalf;
varying float vRadius;
varying float vBlur;
varying vec3 vColor;

float hash(float n) { return fract(sin(n) * 43758.5453); }

vec2 place(float life, vec4 r, vec2 span) {
  float climb = life * (0.62 + 0.38 * life) * mix(0.45, 1.15, r.x);
  float sway = sin(life * mix(5.0, 14.0, r.y) + r.z * 6.28) * mix(0.02, 0.11, r.w);
  return vec2((r.z - 0.5) * span.x * 1.1 + sway + (r.w - 0.5) * life * 0.7,
              climb * span.y - 0.04);
}

void main() {
  vec2 span = uSize / uUnit;
  float age = uTime * mix(0.14, 0.40, aSeed.y) + aSeed.x * 17.0;
  float turn = floor(age);
  float life = fract(age);
  vec4 r = vec4(hash(aSeed.z * 91.7 + turn * 1.31), hash(aSeed.w * 47.3 + turn * 2.17),
                hash(aSeed.x * 73.1 + turn * 3.73), hash(aSeed.y * 29.9 + turn * 5.11));
  vec2 here = place(life, r, span);
  vec2 trail = here - place(max(life - 0.010, 0.0), r, span);
  float isNear = step(0.88, aSeed.w);
  float reach = length(trail) * uUnit;
  vWay = reach > 0.001 ? trail * uUnit / reach : vec2(0.0, 1.0);
  vBlur = isNear;
  vRadius = max(1.0, uUnit * mix(mix(0.0020, 0.0052, r.x * r.x), mix(0.018, 0.045, r.y), isNear));
  vHalf = isNear > 0.5 ? 0.0 : min(reach * 0.6, vRadius * 7.0);
  vSize = 2.0 * (vHalf + vRadius * 2.4) + 2.0;
  float fade = smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.45, life);
  float flicker = 0.72 + 0.28 * sin(uTime * mix(9.0, 23.0, r.w) + r.z * 40.0);
  float cool = life * life;
  vColor = mix(vec3(1.0, 0.72, 0.30), vec3(0.95, 0.24, 0.05), cool);
  vColor *= fade * flicker * mix(1.0, 0.34, isNear);
  gl_PointSize = vSize;
  gl_Position = vec4(here.x / span.x * 2.0, here.y / span.y * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const SPARKS_FRAGMENT = `
precision highp float;
varying vec2 vWay;
varying float vSize;
varying float vHalf;
varying float vRadius;
varying float vBlur;
varying vec3 vColor;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vSize;
  q.y = -q.y;
  float along = clamp(dot(q, vWay), -vHalf, vHalf);
  float away = length(q - vWay * along) / vRadius;
  float tail = vHalf > 0.0 ? 0.35 + 0.65 * (along / vHalf * 0.5 + 0.5) : 1.0;
  float ember = (smoothstep(1.0, 0.35, away) + 0.34 * exp(-away * away * 0.8)) * tail;
  float disc = smoothstep(1.0, 0.55, away) * (0.7 + 0.3 * smoothstep(0.2, 0.8, away));
  vec3 color = vColor * mix(vec3(ember), disc * vec3(1.0, 0.62, 0.4), vBlur);
  gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)) * mix(1.0, 0.25, vBlur));
}
`;
