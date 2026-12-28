import {
  BACK_FLAMES,
  BURNING_EDGE,
  FRONT_FLAMES,
  FULL_SCREEN,
  NOISE,
  SPARKS_FRAGMENT,
  SPARKS_VERTEX,
} from "./fire-shaders";

export type FireMoment = {
  /** Em segundos. */
  time: number;
  /** 0 em repouso, 1 com as labaredas no alto. */
  surge: number;
  /** A borda da cortina em chamas; `null` com a cortina parada. */
  edge: {
    /** De 0, à esquerda do palco, a 1, à direita. */
    at: number;
    heat: number;
    /** De que lado ficou o que já foi descoberto. */
    side: 1 | -1;
  } | null;
};

export type Fire = {
  /** Medidas do palco em px de CSS; `density` é quantos pixels por px. */
  resize: (width: number, height: number, density: number) => void;
  draw: (moment: FireMoment) => void;
  dispose: () => void;
};

/** Depois deste tempo todos os ruídos voltam ao mesmo ponto, sem salto. */
const LOOP_SECONDS = 800;

const NOISE_SIZE = 256;

type Uniform = "uSize" | "uUnit" | "uTime" | "uSurge" | "uEdge" | "uEdgeHeat" | "uSide";
type Program = {
  use: () => void;
  set: (name: Uniform, ...values: [number] | [number, number]) => void;
};

type Source = { vertex: string; fragment: string; attribute: string };

const onWholeScreen = (fragment: string): Source => ({
  vertex: FULL_SCREEN,
  fragment,
  attribute: "aCorner",
});

/** Entrega o programa à placa de vídeo, sem esperar que ela termine. */
function submit(
  gl: WebGLRenderingContext,
  { vertex, fragment, attribute }: Source,
): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("A placa de vídeo recusou o programa do fogo.");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(program, 0, attribute);
  gl.linkProgram(program);
  return program;
}

function wrap(gl: WebGLRenderingContext, program: WebGLProgram): Program {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? "O fogo não compilou.");
  }
  const locations = new Map<Uniform, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(program),
    set: (name, ...values) => {
      let location = locations.get(name);
      if (location === undefined) {
        location = gl.getUniformLocation(program, name);
        locations.set(name, location);
      }
      if (values.length === 2) gl.uniform2f(location, values[0], values[1]);
      else gl.uniform1f(location, values[0]);
    },
  };
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Compilar trava a página por uns 300 ms se alguém ficar olhando. Aqui a
 * placa trabalha sozinha e a página pergunta, a cada quadro, se terminou; sem
 * esse recurso no navegador, vai um programa por quadro.
 */
async function compile<const Sources extends readonly Source[]>(
  gl: WebGLRenderingContext,
  sources: Sources,
): Promise<{ [Key in keyof Sources]: Program }> {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const programs: Program[] = [];
  if (parallel) {
    const submitted = sources.map((source) => submit(gl, source));
    for (const program of submitted) {
      while (
        !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) &&
        !gl.isContextLost()
      ) {
        await nextFrame();
      }
      programs.push(wrap(gl, program));
    }
  } else {
    for (const source of sources) {
      programs.push(wrap(gl, submit(gl, source)));
      await nextFrame();
    }
  }
  return programs as { [Key in keyof Sources]: Program };
}

/** Desenha o ruído uma vez e o deixa na unidade de textura 0. */
function bakeNoise(gl: WebGLRenderingContext, noise: Program) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D, 0, gl.RGBA, NOISE_SIZE, NOISE_SIZE, 0,
    gl.RGBA, gl.UNSIGNED_BYTE, null,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0,
  );
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error("A placa de vídeo não guarda a textura do fogo.");
  }
  gl.viewport(0, 0, NOISE_SIZE, NOISE_SIZE);
  noise.use();
  noise.set("uSize", NOISE_SIZE);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(target);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR,
  );
}

function openContext(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    // Sem placa de vídeo de verdade, o fogo travaria a página.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(
    gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(0, 0, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { gl, corners };
}

/** A altura de uma labareda, em px de CSS, para o tamanho do palco. */
export function flameUnit(width: number, height: number) {
  return Math.min(0.62 * height, Math.max(260 + 0.2 * width, 0.54 * height));
}

/**
 * O fogo da abertura, em dois planos: `back` fica atrás do hambúrguer e
 * `front`, na frente de tudo. Devolve `null` quando o aparelho não dá conta;
 * a página fica com o clarão feito só em CSS.
 */
export async function createFire(
  back: HTMLCanvasElement,
  front: HTMLCanvasElement,
  sparkCount: number,
): Promise<Fire | null> {
  const behind = openContext(back);
  const ahead = behind && openContext(front);
  if (!behind || !ahead) return null;

  const [[behindNoise, backFlames], [aheadNoise, frontFlames, edgeFlames, sparks]] =
    await Promise.all([
      compile(behind.gl, [onWholeScreen(NOISE), onWholeScreen(BACK_FLAMES)]),
      compile(ahead.gl, [
        onWholeScreen(NOISE),
        onWholeScreen(FRONT_FLAMES),
        onWholeScreen(BURNING_EDGE),
        { vertex: SPARKS_VERTEX, fragment: SPARKS_FRAGMENT, attribute: "aSeed" },
      ]),
    ]);
  bakeNoise(behind.gl, behindNoise);
  bakeNoise(ahead.gl, aheadNoise);

  const seeds = ahead.gl.createBuffer();
  ahead.gl.bindBuffer(ahead.gl.ARRAY_BUFFER, seeds);
  ahead.gl.bufferData(
    ahead.gl.ARRAY_BUFFER,
    Float32Array.from({ length: sparkCount * 4 }, () => Math.random()),
    ahead.gl.STATIC_DRAW,
  );
  ahead.gl.enable(ahead.gl.BLEND);

  let width = 1;
  let height = 1;
  let unit = 1;

  const share = (program: Program, { time, surge }: FireMoment) => {
    program.use();
    program.set("uSize", width, height);
    program.set("uUnit", unit);
    program.set("uTime", time % LOOP_SECONDS);
    program.set("uSurge", surge);
  };

  return {
    resize(cssWidth, cssHeight, density) {
      width = Math.max(1, Math.round(cssWidth * density));
      height = Math.max(1, Math.round(cssHeight * density));
      unit = flameUnit(cssWidth, cssHeight) * density;
      for (const { gl } of [behind, ahead]) {
        gl.canvas.width = width;
        gl.canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    },

    draw(moment) {
      const { edge, surge } = moment;

      share(backFlames, moment);
      behind.gl.drawArrays(behind.gl.TRIANGLES, 0, 3);

      const { gl, corners } = ahead;
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      // Só o pedaço da tela que tem chama: o resto do palco sai de graça.
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, width, Math.ceil(unit * (0.7 + surge * 0.8)));
      share(frontFlames, moment);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (edge && edge.heat > 0) {
        const cut = edge.at * width;
        const tail = unit * 0.95;
        const lead = unit * 0.45;
        const left = cut - (edge.side > 0 ? lead : tail);
        gl.scissor(Math.floor(left), 0, Math.ceil(lead + tail), height);
        share(edgeFlames, moment);
        edgeFlames.set("uEdge", edge.at);
        edgeFlames.set("uEdgeHeat", edge.heat);
        edgeFlames.set("uSide", edge.side);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      gl.disable(gl.SCISSOR_TEST);
      gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      share(sparks, moment);
      gl.drawArrays(gl.POINTS, 0, sparkCount);
    },

    dispose() {
      for (const { gl } of [behind, ahead]) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    },
  };
}
