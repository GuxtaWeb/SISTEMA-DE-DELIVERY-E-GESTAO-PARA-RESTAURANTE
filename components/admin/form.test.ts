import {
  createElement,
  type ComponentProps,
  type FunctionComponent,
} from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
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
