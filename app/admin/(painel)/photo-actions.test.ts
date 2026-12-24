import { beforeEach, expect, test, vi } from "vitest";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { NOT_A_PHOTO } from "@/lib/photos/photo-rules";
import { signPhoto } from "./photo-actions";

const fake = vi.hoisted(() => ({ getAdmin: vi.fn(), signPhotoUpload: vi.fn() }));

vi.mock("@/services/auth", () => ({ getAdmin: fake.getAdmin }));
vi.mock("@/services/photos", () => ({ signPhotoUpload: fake.signPhotoUpload }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ supabase: {} }),
}));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));

const signed = { path: "banner/a.png", uploadUrl: "u", src: "s" };

beforeEach(() => {
  vi.resetAllMocks();
  fake.getAdmin.mockResolvedValue({ id: "u1", email: "" });
  fake.signPhotoUpload.mockResolvedValue(signed);
});

test("o administrador recebe o endereço", async () => {
  expect(await signPhoto("banner", "image/png")).toEqual({
    ok: true,
    data: signed,
  });
  expect(fake.signPhotoUpload).toHaveBeenCalledWith("banner", "image/png");
});

test("quem não é administrador não recebe, e a chave não é usada", async () => {
  fake.getAdmin.mockResolvedValue(null);

  expect(await signPhoto("banner", "image/png")).toEqual({
    ok: false,
    error: SESSION_EXPIRED,
  });
  expect(fake.signPhotoUpload).not.toHaveBeenCalled();
});

test.each([
  ["pasta inventada", "products", "image/png"],
  ["pasta com ../", "../marca", "image/png"],
  ["SVG", "banner", "image/svg+xml"],
  ["GIF", "banner", "image/gif"],
])("%s não é assinado", async (_, folder, type) => {
  const result = await signPhoto(folder as never, type);

  expect(result.ok).toBe(false);
  expect(fake.signPhotoUpload).not.toHaveBeenCalled();
});

test("o tipo recusado diz por quê", async () => {
  expect(await signPhoto("banner", "text/plain")).toEqual({
    ok: false,
    error: NOT_A_PHOTO,
  });
});
