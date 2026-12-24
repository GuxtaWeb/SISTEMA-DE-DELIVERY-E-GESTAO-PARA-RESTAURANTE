import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createFormControl } from "react-hook-form";
import { expect, test, vi } from "vitest";
import {
  changedWhileSaving,
  savedOptions,
} from "@/components/admin/use-saved-form";
import type { SettingsForm } from "@/types/settings";
import { SettingsScreen, shown } from "./settings-screen";

const render = (acceptsSchedule: boolean) =>
  renderToString(
    createElement(SettingsScreen, {
      initial: {
        name: "Tacho",
        description: "",
        phone: "1132345678",
        whatsapp: "",
        address: "",
        pickupMinutes: "30",
        acceptsSchedule,
        scheduleDays: "7",
        logo: null,
      },
      save: vi.fn(),
    }),
  );

test("o cadastro vem em três partes, com o teclado certo no telefone", () => {
  const html = render(true);

  for (const title of ["Seu restaurante", "Contato", "Preparo e agendamento"]) {
    expect(html).toContain(`>${title}</h2>`);
  }
  expect(html).toMatch(/type="tel"[^>]*inputMode="tel"/i);
});

test("os dias à frente só aparecem com o agendamento ligado", () => {
  expect(render(true)).toContain("Quantos dias à frente");
  expect(render(false)).not.toContain("Quantos dias à frente");
});

test("o logotipo vem na primeira parte, com a dica", () => {
  const html = render(true);

  expect(html).toContain("Logotipo");
  expect(html).toContain("De preferência sem fundo.");
});

test("depois de salvar, o logotipo é comparado pelo conteúdo", () => {
  const logo = { path: "marca/a.png", width: 2, height: 1, src: "a" };
  const form: SettingsForm = {
    name: "Tacho",
    description: "",
    phone: "",
    whatsapp: "",
    address: "",
    pickupMinutes: "",
    acceptsSchedule: false,
    scheduleDays: "2",
    logo,
  };

  expect(changedWhileSaving(form, { ...form, logo: { ...logo } })).toEqual([]);
  expect(
    changedWhileSaving(
      { ...form, name: "Outro", logo: { ...logo, path: "marca/b.png" } },
      form,
    ),
  ).toEqual(["name", "logo"]);
  expect(changedWhileSaving({ ...form, logo: null }, form)).toEqual(["logo"]);
});

const logoA = { path: "marca/a.png", width: 1, height: 1, src: "a" };
const logoB = { path: "marca/b.png", width: 1, height: 2, src: "b" };
const logoC = { path: "marca/c.png", width: 9, height: 9, src: "c" };
const stored: SettingsForm = {
  name: "Tacho",
  description: "",
  phone: "1132345678",
  whatsapp: "",
  address: "",
  pickupMinutes: "30",
  acceptsSchedule: false,
  scheduleDays: "7",
  logo: logoA,
};

function typedForm() {
  const form = createFormControl<SettingsForm>(formOptionsOf(stored));
  form.subscribe({ formState: { isDirty: true }, callback: () => {} });
  form.register("name");
  form.register("description");
  form.register("logo");
  return form;
}

const formOptionsOf = (initial: SettingsForm) => savedOptions(shown(initial));

/** O que o `useForm` faz quando `values` muda. */
function arrive(form: ReturnType<typeof typedForm>, next: SettingsForm) {
  const { values, resetOptions } = formOptionsOf(next);
  form.control._reset(values, { keepFieldsRef: true, ...resetOptions });
}

test("o que mudou em outro aparelho chega, e o digitado fica", () => {
  const form = typedForm();
  form.setValue("name", "Meu nome", { shouldDirty: true });

  arrive(form, {
    ...stored,
    name: "Deles",
    description: "Nova",
    logo: logoC,
  });

  expect(form.getValues()).toMatchObject({
    name: "Meu nome",
    description: "Nova",
    phone: "(11) 3234-5678",
    logo: logoC,
  });
});

test.each([logoB, null])(
  "o logotipo trocado ou removido fica inteiro: %o",
  (mine) => {
    const form = typedForm();
    form.setValue("logo", mine, { shouldDirty: true });

    arrive(form, { ...stored, logo: logoC });

    expect(form.getValues("logo")).toEqual(mine);
  },
);
