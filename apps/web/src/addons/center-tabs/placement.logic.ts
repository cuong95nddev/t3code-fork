import type { RightPanelSurface, ThreadRightPanelState } from "~/rightPanelStore";

type Placed = Pick<ThreadRightPanelState, "centerIds">;

/** A file always opens as a tab beside the chat; anything else only from the button there. */
export const isInCenter = (state: Placed, surface: RightPanelSurface): boolean =>
  surface.kind === "file" || state.centerIds?.includes(surface.id) === true;

/**
 * Corrects a change made as if every surface were a panel tab: one that belongs in the center and
 * was selected is shown there, and the panel keeps what it had.
 */
export function placeSurfaces(
  current: ThreadRightPanelState,
  next: ThreadRightPanelState,
  change: {
    /** Not the user's doing: it may add and drop tabs, but not switch the center to one. */
    readonly automatic: boolean;
    /** The surface the user asked for from the center's own button. */
    readonly toCenter?: string | undefined;
  },
): ThreadRightPanelState {
  const { toCenter } = change;
  const wanted = [...(next.centerIds ?? []), ...(toCenter === undefined ? [] : [toCenter])];
  const centerIds = [...new Set(wanted)].filter((id) =>
    next.surfaces.some((surface) => surface.id === id),
  );
  const inCenter = (surface: RightPanelSurface) => isInCenter({ centerIds }, surface);

  const selected = next.surfaces.find((surface) => surface.id === next.activeSurfaceId);
  let { surfaces, isOpen, activeSurfaceId, centerSurfaceId } = next;
  if (selected !== undefined && inCenter(selected)) {
    // Opening a file takes the place of the panel's file tree, which stays here.
    const tree = current.surfaces.find((surface) => surface.kind === "files");
    const opensFile = selected.kind === "file" && !current.surfaces.includes(selected);
    if (opensFile && tree && !isInCenter(current, tree) && !surfaces.includes(tree)) {
      surfaces = surfaces.toSpliced(current.surfaces.indexOf(tree), 0, tree);
    }
    const panelTabs = surfaces.filter((surface) => !inCenter(surface));
    const before = panelTabs.find((surface) => surface.id === current.activeSurfaceId);
    const launcherShown = current.activeSurfaceId === null;
    // Closing the panel's tab selects the next in the list, which can be one of the center's.
    const closedPanelTab =
      !launcherShown &&
      before === undefined &&
      next.surfaces.length < current.surfaces.length &&
      current.surfaces.includes(selected);
    activeSurfaceId = before?.id ?? (launcherShown ? null : (panelTabs.at(-1)?.id ?? null));
    isOpen = current.isOpen && (launcherShown || activeSurfaceId !== null);
    if (toCenter === selected.id || (!change.automatic && !closedPanelTab)) {
      centerSurfaceId = selected.id;
    }
  }
  if (centerSurfaceId !== undefined && !surfaces.some(({ id }) => id === centerSurfaceId)) {
    // The shown tab was closed: its neighbor takes over, or else the chat.
    const index = current.surfaces
      .filter((surface) => isInCenter(current, surface))
      .findIndex((surface) => surface.id === centerSurfaceId);
    const left = surfaces.filter(inCenter);
    centerSurfaceId = left[Math.min(index, left.length - 1)]?.id;
  }
  const { centerIds: _ids, centerSurfaceId: _shown, ...rest } = next;
  const placed = {
    ...rest,
    surfaces,
    isOpen,
    activeSurfaceId,
    ...(centerIds.length > 0 ? { centerIds } : {}),
    ...(centerSurfaceId === undefined ? {} : { centerSurfaceId }),
  };
  return change.automatic && isSameView(current, placed) ? current : placed;
}

/** An automatic change that placement undid entirely must not look like one. */
function isSameView(current: ThreadRightPanelState, placed: ThreadRightPanelState): boolean {
  const keys = new Set([...Object.keys(current), ...Object.keys(placed)]) as Set<
    keyof ThreadRightPanelState
  >;
  const sameList = (left: unknown, right: unknown) =>
    Array.isArray(left) &&
    Array.isArray(right) &&
    left.length === right.length &&
    left.every((entry, index) => entry === right[index]);
  return [...keys].every(
    (key) => current[key] === placed[key] || sameList(current[key], placed[key]),
  );
}

const panels = new WeakMap<ThreadRightPanelState, ThreadRightPanelState>();

/** The right panel's part of the state, the same object for the same state. */
export function panelPart(state: ThreadRightPanelState): ThreadRightPanelState {
  if (!state.surfaces.some((surface) => isInCenter(state, surface))) return state;
  const known = panels.get(state);
  if (known) return known;
  const surfaces = state.surfaces.filter((surface) => !isInCenter(state, surface));
  const selected = surfaces.some((surface) => surface.id === state.activeSurfaceId);
  const part = {
    ...state,
    surfaces,
    // Saved before files had tabs of their own: a panel that showed only them is closed.
    isOpen: state.isOpen && (selected || state.activeSurfaceId === null),
    activeSurfaceId: selected ? state.activeSurfaceId : (surfaces[0]?.id ?? null),
  };
  panels.set(state, part);
  return part;
}
