import { createFormControl } from "react-hook-form";
import { expect, test } from "vitest";
import { changedWhileSaving, savedOptions } from "./use-saved-form";

type Form = {
  name: string;
  fee: number | null;
  ranges: { from: string; to: string }[];
};

const range = (from: string, to = "") => ({ from, to });
const stored: Form = {
  name: "Centro",
  fee: null,
  ranges: [range("12345-000"), range("12345-100", "12345-199")],
};

function formOf(saved: Form) {
  const form = createFormControl<Form>(savedOptions(saved));
  form.subscribe({ formState: { isDirty: true }, callback: () => {} });
  form.register("name");
  form.register("fee");
  form.register("ranges");
  return form;
}

/** O que o `useForm` faz quando `values` muda. */
function arrive(form: ReturnType<typeof formOf>, next: Form) {
  const { values, resetOptions } = savedOptions(next);
  form.control._reset(values, { keepFieldsRef: true, ...resetOptions });
}

test.each([
  ["linha mudada", [range("12345-000"), range("12345-200")]],
  ["linha a menos", [range("12345-000")]],
  ["linha a mais", [...stored.ranges, range("")]],
  ["lista esvaziada", []],
])("a lista mexida fica inteira: %s", (_, mine) => {
  for (const theirs of [
    [range("12345-900", "12345-999")],
    [range("12345-500"), range("12345-600"), range("12345-700", "12345-799")],
    [],
  ]) {
    const form = formOf(stored);
    form.setValue("ranges", mine, { shouldDirty: true });

    arrive(form, { ...stored, name: "Deles", ranges: theirs });

    expect(form.getValues()).toEqual({
      ...stored,
      name: "Deles",
      ranges: mine,
    });

    // Descartar volta ao que chegou.
    form.reset(undefined, { keepDirtyValues: false });
    expect(form.getValues("ranges")).toEqual(theirs);
  }
});

test("a lista sem mexer recebe a que chegou", () => {
  const form = formOf(stored);
  form.setValue("name", "Meu", { shouldDirty: true });

  arrive(form, { ...stored, ranges: [range("12345-900")] });

  expect(form.getValues()).toEqual({
    name: "Meu",
    fee: null,
    ranges: [range("12345-900")],
  });
});

test("o que se mexeu enquanto salvava é achado por conteúdo", () => {
  const sent = structuredClone(stored);

  expect(changedWhileSaving(stored, sent)).toEqual([]);
  expect(changedWhileSaving({ ...stored, fee: NaN, ranges: [] }, sent)).toEqual(
    ["fee", "ranges"],
  );
});
