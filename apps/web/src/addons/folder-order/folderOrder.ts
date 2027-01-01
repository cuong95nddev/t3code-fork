/** A thread row in a project folder, or in Pinned above the folders, and the side of it to drop on. */
export interface FolderDrop {
  readonly overKey: string;
  readonly below: boolean;
}

const EDGE_ATTRIBUTE = "data-folder-drop";
/** Draws the line where the dragged thread lands; for the list, so that rows need no state. */
export const FOLDER_DROP_LINE_CLASS_NAME =
  "[&>[data-folder-drop]]:relative [&>[data-folder-drop]]:after:pointer-events-none [&>[data-folder-drop]]:after:absolute [&>[data-folder-drop]]:after:inset-x-2 [&>[data-folder-drop]]:after:z-20 [&>[data-folder-drop]]:after:h-0.5 [&>[data-folder-drop]]:after:rounded-full [&>[data-folder-drop]]:after:bg-primary [&>[data-folder-drop]]:after:content-[''] [&>[data-folder-drop=above]]:after:top-0 [&>[data-folder-drop=below]]:after:bottom-0";

/** Rows that can trade places: one folder's, or Pinned's outside a thread group. */
function listOf(item: HTMLElement): string | null {
  const parent = item.querySelector<HTMLElement>("[data-sidebar-row]")?.dataset.sidebarParent;
  if (item.dataset.sidebarSection === "pinned") return parent === undefined ? "pinned" : null;
  return parent?.startsWith("folder:") ? parent : null;
}

export function findFolderDrop(
  list: HTMLElement | null,
  draggedKey: string,
  point: { readonly x: number; readonly y: number },
): { readonly item: HTMLElement; readonly drop: FolderDrop } | null {
  const dragged = list?.querySelector<HTMLElement>(
    `[data-thread-item="${CSS.escape(draggedKey)}"]`,
  );
  const item = document
    .elementFromPoint(point.x, point.y)
    ?.closest<HTMLElement>("[data-thread-item]");
  const overKey = item?.dataset.threadItem;
  if (!dragged || !item || !overKey || item === dragged || !list?.contains(item)) return null;
  const from = listOf(dragged);
  if (from === null || from !== listOf(item)) return null;
  const { top, height } = item.getBoundingClientRect();
  return { item, drop: { overKey, below: point.y > top + height / 2 } };
}

let marked: HTMLElement | null = null;
export function showFolderDrop(target: ReturnType<typeof findFolderDrop>) {
  if (marked !== target?.item) marked?.removeAttribute(EDGE_ATTRIBUTE);
  marked = target?.item ?? null;
  marked?.setAttribute(EDGE_ATTRIBUTE, target?.drop.below ? "below" : "above");
}

/** `order` with `key` right beside the row it was dropped on. */
export function moveBeside(
  order: readonly string[],
  key: string,
  { overKey, below }: FolderDrop,
): readonly string[] {
  const rest = order.filter((entry) => entry !== key);
  const at = rest.indexOf(overKey);
  return at === -1 ? order : rest.toSpliced(at + (below ? 1 : 0), 0, key);
}
