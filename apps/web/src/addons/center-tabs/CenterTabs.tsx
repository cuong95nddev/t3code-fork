import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useGT, useMessages } from "gt-react";

import { SurfaceIcon, previewFaviconOf, surfaceTitle } from "~/components/RightPanelTabs";
import { PanelTabCloseButton } from "~/components/ui/panel-tab-close-button";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import { contextMenuSourceOf } from "~/contextMenuSource";
import { useTheme } from "~/hooks/useTheme";
import { cn } from "~/lib/utils";
import { readLocalApi } from "~/localApi";
import { useThreadPreviewState } from "~/previewStateStore";
import { isPreviewFileSurface, type RightPanelSurface } from "~/rightPanelStore";

import { type CenterAddActions, CenterAddMenu } from "./CenterAddMenu";

/** The tabs beside the chat, after the chat's own in its header. */
export function CenterTabs(props: {
  readonly threadRef: ScopedThreadRef;
  readonly surfaces: ReadonlyArray<RightPanelSurface>;
  readonly terminalLabelsById: ReadonlyMap<string, string>;
  readonly add: CenterAddActions;
  readonly shownId: string | undefined;
  readonly pendingIds: ReadonlySet<string>;
  readonly onShow: (surface: RightPanelSurface) => void;
  readonly onKeep: (relativePath: string) => void;
  readonly onClose: (surfaces: ReadonlyArray<RightPanelSurface>) => void;
  readonly onCopyPath: (relativePath: string) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const previews = useThreadPreviewState(props.threadRef);
  const { resolvedTheme } = useTheme();
  const { surfaces } = props;
  const openMenu = async (event: React.MouseEvent, surface: RightPanelSurface) => {
    event.preventDefault();
    event.stopPropagation();
    const index = surfaces.indexOf(surface);
    const path =
      surface.kind === "file" && surface.attachment === undefined ? surface.relativePath : null;
    const action = await readLocalApi()?.contextMenu.show(
      [
        ...(isPreviewFileSurface(surface) ? [{ id: "keep" as const, label: gt`Keep open` }] : []),
        ...(path === null ? [] : [{ id: "copy-path" as const, label: gt`Copy path` }]),
        { id: "close" as const, label: gt`Close` },
        { id: "close-others" as const, label: gt`Close others`, disabled: surfaces.length < 2 },
        {
          id: "close-to-right" as const,
          label: gt`Close to the right`,
          disabled: index === surfaces.length - 1,
        },
        { id: "close-all" as const, label: gt`Close all` },
      ],
      { x: event.clientX, y: event.clientY },
      contextMenuSourceOf(event),
    );
    if (action === "keep" && path !== null) props.onKeep(path);
    else if (action === "copy-path" && path !== null) props.onCopyPath(path);
    else if (action === "close") props.onClose([surface]);
    else if (action === "close-others") props.onClose(surfaces.filter((tab) => tab !== surface));
    else if (action === "close-to-right") props.onClose(surfaces.slice(index + 1));
    else if (action === "close-all") props.onClose(surfaces);
  };
  return (
    <div className="flex h-full min-w-0 flex-1 items-center gap-1">
      <div
        role="group"
        aria-label={gt`Open tabs`}
        data-center-tabs
        className="flex h-full min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]"
      >
        {surfaces.map((surface) => {
          const shown = surface.id === props.shownId;
          const name = surfaceTitle(surface, previews.sessions, props.terminalLabelsById, m);
          const favicon = previewFaviconOf(surface, previews.sessions, previews.desktopByTabId);
          return (
            <div
              key={surface.id}
              data-center-tab={surface.id}
              ref={(tab) => {
                if (shown) tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
              onContextMenu={(event) => void openMenu(event, surface)}
              onMouseDown={(event) => {
                if (event.button === 1) event.preventDefault();
              }}
              onAuxClick={(event) => {
                if (event.button === 1) props.onClose([surface]);
              }}
              className={cn(
                "group/tab relative isolate flex h-6 max-w-44 shrink-0 items-center gap-1 rounded-md pr-2 pl-1.5 text-xs [-webkit-app-region:no-drag]",
                shown
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              <PanelTabCloseButton
                label={gt`Close ${{ title: name }}`}
                onClick={() => props.onClose([surface])}
              >
                <SurfaceIcon
                  surface={surface}
                  previewUrl={favicon.url}
                  previewCapturedUrl={favicon.capturedUrl}
                  theme={resolvedTheme}
                  environmentId={props.threadRef.environmentId}
                  pullRequestStatusSeed={undefined}
                />
                {props.pendingIds.has(surface.id) ? (
                  <span
                    aria-hidden
                    className="absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full bg-current"
                  />
                ) : null}
              </PanelTabCloseButton>
              <SharedTooltipTrigger
                label={surface.kind === "file" ? surface.relativePath : name}
                render={
                  <button
                    type="button"
                    aria-pressed={shown}
                    onClick={() => props.onShow(surface)}
                    onDoubleClick={() => {
                      if (isPreviewFileSurface(surface)) props.onKeep(surface.relativePath);
                    }}
                    className="flex min-w-0 cursor-pointer items-center outline-none before:absolute before:inset-0 before:-z-10 before:rounded-md focus-visible:before:ring-2 focus-visible:before:ring-inset focus-visible:before:ring-ring"
                  />
                }
              >
                <span
                  className={cn("truncate", isPreviewFileSurface(surface) && "italic")}
                  dir="auto"
                >
                  {name}
                </span>
              </SharedTooltipTrigger>
            </div>
          );
        })}
      </div>
      <CenterAddMenu actions={props.add} />
    </div>
  );
}
