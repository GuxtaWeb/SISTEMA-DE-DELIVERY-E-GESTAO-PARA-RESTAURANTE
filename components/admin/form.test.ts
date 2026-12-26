import {
  createElement,
  type ComponentProps,
  type FunctionComponent,
} from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { NO_ANSWER, NO_ANSWER_NEW } from "@/lib/panel/save";
import { PanelForm } from "./form";

test("um envio antes do JavaScript não põe o digitado no endereço", () => {
  const html = renderToString(
    createElement(
      // O tipo pede o filho nas props, e o lint pede fora delas.
      PanelForm as FunctionComponent<
        Omit<ComponentProps<typeof PanelForm>, "children">
      >,
      { onSubmit: vi.fn(), isDirty: false, isSaving: false },
      null,
    ),
  );

  expect(html).toMatch(/<form[^>]*method="post"/);
});

test("sem resposta de um cadastro novo, leva à lista em outra aba", () => {
  const render = (error: string) =>
    renderToString(
      createElement(
        PanelForm as FunctionComponent<
          Omit<ComponentProps<typeof PanelForm>, "children">
        >,
        {
          onSubmit: vi.fn(),
          isDirty: true,
          isSaving: false,
          error,
          listHref: "/admin/categorias",
        },
        null,
      ),
    );

  expect(render(NO_ANSWER_NEW)).toMatch(
    /<a href="\/admin\/categorias" target="_blank"/,
  );
  expect(render(NO_ANSWER)).not.toContain("<a ");
  for (const error of [NO_ANSWER, NO_ANSWER_NEW]) {
    expect(render(error)).not.toContain("Não salvo");
  }
  expect(render("Outro erro")).toContain("Não salvo");
});
