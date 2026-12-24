import { describe, expect, test, vi } from "vitest";
import { createPhotoUpload, type PhotoValue } from "./photo-upload";
import { createUploadGroup } from "./upload-group";

const settle = () => new Promise((resolve) => setTimeout(resolve));

function field(group: ReturnType<typeof createUploadGroup>) {
  const sends: Array<(value: PhotoValue) => void> = [];
  const done = vi.fn();
  const upload = createPhotoUpload({
    reduce: async () => ({
      blob: new Blob(),
      width: 1,
      height: 1,
      type: "image/webp",
    }),
    upload: () => new Promise((resolve) => sends.push(resolve)),
    createUrl: () => "blob:x",
    revokeUrl: () => {},
    onState: () => {},
    onBusy: (isBusy) => member.setBusy(isBusy),
    onDone: done,
  });
  const member = group.join(upload.cancel);
  return { upload, sends, done };
}

describe("os envios de um formulário", () => {
  test("há envio enquanto qualquer um deles não terminar", async () => {
    const onBusy = vi.fn();
    const group = createUploadGroup(onBusy);
    const first = field(group);
    const second = field(group);
    first.upload.pick(new Blob());
    second.upload.pick(new Blob());
    await settle();
    first.sends[0]({ path: "a", width: 1, height: 1, src: "a" });
    await settle();
    expect(onBusy).toHaveBeenLastCalledWith(true);
    second.sends[0]({ path: "b", width: 1, height: 1, src: "b" });
    await settle();
    expect(onBusy).toHaveBeenLastCalledWith(false);
  });

  test("descartar cancela todos, e a resposta atrasada não volta", async () => {
    const onBusy = vi.fn();
    const group = createUploadGroup(onBusy);
    const fields = [field(group), field(group)];
    fields.forEach(({ upload }) => upload.pick(new Blob()));
    await settle();
    group.cancelAll();
    fields.forEach(({ sends }) =>
      sends[0]({ path: "a", width: 1, height: 1, src: "a" }),
    );
    await settle();
    fields.forEach(({ done }) => expect(done).not.toHaveBeenCalled());
    expect(onBusy).toHaveBeenLastCalledWith(false);
  });
});
