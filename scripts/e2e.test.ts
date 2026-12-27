import { describe, expect, it } from "vitest";
import { parseArgs } from "./e2e.mjs";
import { isLocal } from "./local-db.cjs";

describe("isLocal", () => {
  it.each(["http://127.0.0.1:54321", "http://localhost:54321", "http://[::1]:54321"])(
    "aceita o banco deste computador: %s",
    (address) => expect(isLocal(address)).toBe(true),
  );

  it.each([
    "https://abc.supabase.co",
    "http://localhost.exemplo.com",
    "http://192.168.0.10:54321",
    "http://127.0.0.1@exemplo.com",
    "",
  ])("recusa qualquer outro: %s", (address) =>
    expect(isLocal(address)).toBe(false),
  );
});

it("fica com as próprias opções e passa as outras ao Playwright", () => {
  expect(parseArgs(["--mesmo-build", "--project=chrome-360", "fluxo"])).toEqual({
    keepBuild: true,
    isLong: false,
    rest: ["--project=chrome-360", "fluxo"],
  });
});
