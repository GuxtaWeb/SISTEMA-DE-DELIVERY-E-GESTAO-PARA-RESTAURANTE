type TextField = Pick<
  HTMLInputElement,
  "value" | "selectionStart" | "setSelectionRange"
>;

/** Formata o campo sem jogar o cursor para o fim quando se corrige no meio. */
export function applyMask(field: TextField, mask: (typed: string) => string) {
  const typed = field.value;
  const caret = field.selectionStart ?? typed.length;
  const digitsBefore = typed.slice(0, caret).replace(/\D/g, "").length;

  const masked = mask(typed);
  field.value = masked;

  let position = caret === typed.length ? masked.length : 0;
  for (let seen = 0; position < masked.length && seen < digitsBefore; ) {
    if (/\d/.test(masked[position])) seen += 1;
    position += 1;
  }
  field.setSelectionRange(position, position);
}
