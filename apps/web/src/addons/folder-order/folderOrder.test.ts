import { expect, it } from "vite-plus/test";

import { moveBeside } from "./folderOrder";

it("puts a thread beside the row it was dropped on, past other projects' threads", () => {
  const order = ["a", "other", "b", "c"];
  expect(moveBeside(order, "c", { overKey: "a", below: false })).toEqual(["c", "a", "other", "b"]);
  expect(moveBeside(order, "a", { overKey: "b", below: true })).toEqual(["other", "b", "a", "c"]);
  expect(moveBeside(order, "a", { overKey: "gone", below: true })).toBe(order);
});
