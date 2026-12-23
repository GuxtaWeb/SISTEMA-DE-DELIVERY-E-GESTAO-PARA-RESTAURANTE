import { expect, test } from "vitest";
import { readOrder } from "./read-order";

test.each(["142", "", "../admin", "123e4567-e12b-12d1-a456-426655440000"])(
  "sem pedido: %s",
  async (token) => {
    expect(await readOrder(token)).toBeNull();
  },
);
