import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, RunId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { afterAll, beforeAll, beforeEach, expect, it } from "vite-plus/test";

import {
  selectThreadRightPanelState,
  setSurfacePlacement,
  useRightPanelStore,
} from "~/rightPanelStore";

import { panelPart, placeSurfaces } from "./placement.logic";

const ref = scopeThreadRef(EnvironmentId.make("env"), ThreadId.make("thread"));
const store = () => useRightPanelStore.getState();
const state = () => selectThreadRightPanelState(store().byThreadKey, ref);
const shown = () => {
  const { isOpen, activeSurfaceId, surfaces } = panelPart(state());
  return {
    center: state().centerSurfaceId,
    panel: isOpen ? activeSurfaceId : "closed",
    panelTabs: surfaces.map((surface) => surface.id),
  };
};

let toCenter: string | undefined;
beforeAll(() =>
  setSurfacePlacement((current, next, { automatic }) =>
    placeSurfaces(current, next, { automatic, toCenter }),
  ),
);
afterAll(() => setSurfacePlacement((_current, next) => next));
beforeEach(() => {
  toCenter = undefined;
  useRightPanelStore.setState({ byThreadKey: {} });
});

it("opens files in the center and leaves the panel as it is", () => {
  store().openFile(ref, "a.md");
  expect(shown()).toEqual({ center: "file:a.md", panel: "closed", panelTabs: [] });

  store().open(ref, "files");
  store().openFile(ref, "b.md");
  expect(shown()).toEqual({ center: "file:b.md", panel: "files", panelTabs: ["files"] });

  store().activateSurface(ref, "file:a.md");
  expect(shown()).toMatchObject({ center: "file:a.md", panel: "files" });
});

it("closes a file to its neighbor, then to the chat, without touching the panel", () => {
  store().open(ref, "diff");
  for (const path of ["a.md", "b.md"]) store().openFile(ref, path);
  store().closeSurface(ref, "file:b.md");
  expect(shown()).toMatchObject({ center: "file:a.md", panel: "diff" });
  store().closeSurface(ref, "file:a.md");
  expect(shown()).toEqual({ center: undefined, panel: "diff", panelTabs: ["diff"] });
});

it("does not show a file because a panel tab closed or an agent opened one", () => {
  store().openFile(ref, "a.md");
  useRightPanelStore.setState(({ byThreadKey }) => ({
    byThreadKey: Object.fromEntries(
      Object.entries(byThreadKey).map(([key, { centerSurfaceId: _shown, ...rest }]) => [key, rest]),
    ),
  }));
  store().openProactive(
    ref,
    { kind: "diff", turnId: RunId.make("run") },
    store().getUserActionRevision(ref),
  );
  expect(shown()).toEqual({ center: undefined, panel: "diff", panelTabs: ["diff"] });
  store().closeSurface(ref, "diff");
  expect(shown()).toEqual({ center: undefined, panel: "closed", panelTabs: [] });
});

it("keeps what the center's button opened beside the chat, and the panel's own in the panel", () => {
  store().open(ref, "files");
  toCenter = "browser:1";
  store().openBrowser(ref, "1");
  toCenter = undefined;
  expect(shown()).toEqual({ center: "browser:1", panel: "files", panelTabs: ["files"] });

  store().openBrowser(ref, "2");
  expect(shown()).toEqual({
    center: "browser:1",
    panel: "browser:2",
    panelTabs: ["files", "browser:2"],
  });
  store().openFile(ref, "a.md");
  expect(shown()).toEqual({
    center: "file:a.md",
    panel: "browser:2",
    panelTabs: ["files", "browser:2"],
  });
  store().closeSurface(ref, "file:a.md");
  expect(shown()).toMatchObject({ center: "browser:1" });
  store().closeSurface(ref, "browser:1");
  expect(shown()).toMatchObject({ center: undefined, panel: "browser:2" });
});

it("does not switch to a file when browser sessions are synced", () => {
  store().openFile(ref, "a.md");
  store().openFile(ref, "b.md");
  const before = state();
  store().reconcileBrowserSurfaces(ref, []);
  expect(state()).toBe(before);
});
