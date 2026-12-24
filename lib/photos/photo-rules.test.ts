import { describe, expect, test } from "vitest";
import { outputType, photoKind, targetSize } from "./photo-rules";

const bytes = (...parts: Array<string | number[]>) =>
  Uint8Array.from(
    parts.flatMap((part) =>
      typeof part === "string"
        ? [...part].map((char) => char.charCodeAt(0))
        : part,
    ),
  );

describe("medidas da foto", () => {
  test("o maior lado desce até o limite, deitada ou de pé", () => {
    expect(targetSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(targetSize(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  test("nunca aumenta nem zera um lado", () => {
    expect(targetSize(300, 200, 1600)).toEqual({ width: 300, height: 200 });
    expect(targetSize(8000, 2, 1600)).toEqual({ width: 1600, height: 1 });
  });
});

describe("o tipo pelo começo do arquivo", () => {
  test.each([
    ["jpeg", bytes([0xff, 0xd8, 0xff, 0xe1])],
    ["png", bytes([0x89], "PNG\r\n")],
    ["gif", bytes("GIF89a")],
    ["webp", bytes("RIFF", [1, 2, 3, 4], "WEBPVP8 ")],
    ["bmp", bytes("BM", [0, 0])],
    ["heic", bytes([0, 0, 0, 24], "ftypheic")],
    ["heic", bytes([0, 0, 0, 24], "ftypmif1")],
    ["avif", bytes([0, 0, 0, 28], "ftypavif")],
  ])("%s é foto", (kind, start) => {
    expect(photoKind(start)).toBe(kind);
  });

  test.each([
    ["vídeo do celular", bytes([0, 0, 0, 24], "ftypmp42")],
    ["vídeo do iPhone", bytes([0, 0, 0, 20], "ftypqt  ")],
    ["PDF", bytes("%PDF-1.7")],
    ["SVG", bytes("<svg xmlns=")],
    ["áudio RIFF", bytes("RIFF", [1, 2, 3, 4], "WAVE")],
    ["vazio", bytes()],
  ])("%s não é", (_, start) => {
    expect(photoKind(start)).toBeNull();
  });
});

describe("o formato gravado", () => {
  test("WebP quando o aparelho grava", () => {
    expect(outputType(true, false)).toBe("image/webp");
    expect(outputType(true, true)).toBe("image/webp");
  });

  test("sem WebP, PNG só para quem tem transparência", () => {
    expect(outputType(false, false)).toBe("image/jpeg");
    expect(outputType(false, true)).toBe("image/png");
  });
});
