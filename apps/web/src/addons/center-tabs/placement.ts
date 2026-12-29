import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

import { readRightPanelSheetLayout } from "~/hooks/useRightPanelSheetLayout";
import { type RightPanelKind, setSurfacePlacement, useRightPanelStore } from "~/rightPanelStore";

import { placeSurfaces } from "./placement.logic";

/** Narrow windows have no room for tabs in the header; everything stays in the panel's sheet. */
export const hasCenter = () => !readRightPanelSheetLayout(window);

// A browser opens only once the server made its session, so the request outlives the click.
const REQUEST_MS = 15_000;
let requested: { threadKey: string; kind: RightPanelKind; until: number } | null = null;

/** Runs `add`, and shows the surface of `kind` it opens as a tab beside the chat. */
export function addToCenter(ref: ScopedThreadRef, kind: RightPanelKind, add: () => void) {
  requested = { threadKey: scopedThreadKey(ref), kind, until: Date.now() + REQUEST_MS };
  add();
}

setSurfacePlacement((current, next, { threadKey, automatic }) => {
  if (!hasCenter()) return next;
  const selected = next.surfaces.find((surface) => surface.id === next.activeSurfaceId);
  const answers =
    requested !== null &&
    requested.threadKey === threadKey &&
    requested.kind === selected?.kind &&
    // An agent's change can select a tab that was there before the request.
    (!automatic || !current.surfaces.includes(selected)) &&
    Date.now() < requested.until;
  if (answers) requested = null;
  return placeSurfaces(current, next, {
    automatic,
    toCenter: answers ? selected?.id : undefined,
  });
});

export function showChat(ref: ScopedThreadRef) {
  const threadKey = scopedThreadKey(ref);
  useRightPanelStore.setState(({ byThreadKey }) => {
    const current = byThreadKey[threadKey];
    if (current?.centerSurfaceId === undefined) return {};
    const { centerSurfaceId: _shown, ...rest } = current;
    return { byThreadKey: { ...byThreadKey, [threadKey]: rest } };
  });
}
