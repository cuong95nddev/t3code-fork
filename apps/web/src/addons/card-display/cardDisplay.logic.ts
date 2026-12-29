import {
  DEFAULT_SIDEBAR_ROW_LAYOUT,
  moveSidebarRowToken,
  type SidebarRowItemId,
  type SidebarRowLayout,
} from "@t3tools/client-runtime/thread-row-layout";

const LINES = ["top", "middle", "bottom"] as const;

export const showsItem = (layout: SidebarRowLayout, id: SidebarRowItemId) =>
  LINES.some((line) => layout[line].some((token) => token.id === id));

/** Puts an item back where the default layout has it, beside the neighbors still there. */
function home(layout: SidebarRowLayout, id: SidebarRowItemId) {
  for (const line of LINES) {
    const order = DEFAULT_SIDEBAR_ROW_LAYOUT[line].map((token) => token.key);
    const at = order.indexOf(id);
    if (at === -1) continue;
    const before = new Set(order.slice(0, at));
    const previous = layout[line].findLastIndex((token) => before.has(token.key));
    return { line, index: previous + 1 };
  }
  // Hidden by default, as the branch is: after the project on the first line, as in Tern.
  const project = layout.top.findLastIndex(
    (token) => token.id === "projectIcon" || token.id === "projectName",
  );
  return { line: "top" as const, index: project + 1 };
}

export function setItemShown(
  layout: SidebarRowLayout,
  id: SidebarRowItemId,
  shown: boolean,
): SidebarRowLayout {
  if (shown === showsItem(layout, id)) return layout;
  if (!shown) return moveSidebarRowToken(layout, id, "hidden", Number.POSITIVE_INFINITY);
  const { line, index } = home(layout, id);
  return moveSidebarRowToken(layout, id, line, index);
}
