import {
  DEFAULT_SIDEBAR_ROW_LAYOUT,
  isDefaultSidebarRowLayout,
  SIDEBAR_ROW_ITEMS,
} from "@t3tools/client-runtime/thread-row-layout";
import { expect, it } from "vite-plus/test";

import { setItemShown, showsItem } from "./cardDisplay.logic";

it("hides each item and puts it back where it was", () => {
  for (const { id } of SIDEBAR_ROW_ITEMS) {
    if (id === "title" || id === "spacer" || !showsItem(DEFAULT_SIDEBAR_ROW_LAYOUT, id)) continue;
    const hidden = setItemShown(DEFAULT_SIDEBAR_ROW_LAYOUT, id, false);
    expect(showsItem(hidden, id)).toBe(false);
    expect(isDefaultSidebarRowLayout(setItemShown(hidden, id, true)), id).toBe(true);
  }
});

it("shows the branch after the project on the first line", () => {
  const layout = setItemShown(DEFAULT_SIDEBAR_ROW_LAYOUT, "branch", true);
  expect(layout.top.map((token) => token.id)).toEqual([
    "projectIcon",
    "projectName",
    "branch",
    "spacer",
    "time",
  ]);
});
