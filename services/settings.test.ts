import { beforeEach, expect, test, vi } from "vitest";
import { saveSettings } from "./settings";

const fake = vi.hoisted(() => ({
  confirmPhoto: vi.fn(),
  removeOldPhoto: vi.fn(),
}));

vi.mock("./photos", () => fake);
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const OLD = "marca/antigo.png";
const logo = { path: "marca/novo.png", width: 320, height: 80 };
const row = {
  name: "Cantina",
  description: null,
  phone: null,
  whatsapp: null,
  address: null,
  pickup_minutes: null,
  scheduling_enabled: false,
  scheduling_max_days: 2,
  logo_path: logo.path,
  logo_width: logo.width,
  logo_height: logo.height,
};

const update = vi.fn();
/** A leitura do caminho atual e o que o update devolve. */
function client(updated: { data: unknown; error: unknown; status: number }) {
  update.mockReturnValue({
    eq: () => ({ select: async () => updated }),
  });
  const current = { data: { logo_path: OLD }, error: null, status: 200 };
  return {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => current }) }),
      update,
    }),
  } as unknown as Parameters<typeof saveSettings>[0];
}

const save = (
  supabase: Parameters<typeof saveSettings>[0],
  chosen: typeof logo | null = logo,
) => saveSettings(supabase, "https://exemplo.supabase.co", { logo: chosen });

const written = { data: [row], error: null, status: 200 };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.confirmPhoto.mockResolvedValue(null);
});

test("grava as três colunas e só depois apaga o logotipo antigo", async () => {
  const supabase = client(written);

  expect(await save(supabase)).toMatchObject({
    logo: { ...logo, src: expect.stringContaining(logo.path) },
  });
  expect(fake.confirmPhoto).toHaveBeenCalledWith(supabase, "marca", logo, OLD);
  expect(update).toHaveBeenCalledWith({
    logo_path: logo.path,
    logo_width: 320,
    logo_height: 80,
  });
  expect(fake.removeOldPhoto).toHaveBeenCalledWith(supabase, OLD, logo.path);
  expect(update.mock.invocationCallOrder[0]).toBeLessThan(
    fake.removeOldPhoto.mock.invocationCallOrder[0],
  );
});

test("sem logotipo, as três vão nulas", async () => {
  await save(client(written), null);

  expect(update).toHaveBeenCalledWith({
    logo_path: null,
    logo_width: null,
    logo_height: null,
  });
});

test("foto recusada não grava nem apaga", async () => {
  fake.confirmPhoto.mockResolvedValue("A foto não chegou.");

  expect(await save(client(written))).toEqual({
    photoError: "A foto não chegou.",
  });
  expect(update).not.toHaveBeenCalled();
  expect(fake.removeOldPhoto).not.toHaveBeenCalled();
});

test.each([
  ["sem alcançar linha", { data: [], error: null, status: 200 }, "not_admin"],
  [
    "com o banco recusando",
    { data: null, error: { code: "23514" }, status: 400 },
    "invalid",
  ],
])("update %s não apaga o antigo", async (_, answer, result) => {
  expect(await save(client(answer))).toBe(result);
  expect(fake.removeOldPhoto).not.toHaveBeenCalled();
});
