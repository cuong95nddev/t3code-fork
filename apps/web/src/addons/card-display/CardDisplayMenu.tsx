import { useAtomValue } from "@effect/atom-react";
import type { ContextMenuItem } from "@t3tools/contracts/ipc";
import * as Atom from "effect/reactivity/Atom";
import { useNavigate } from "@tanstack/react-router";
import { msg, T, useGT, useMessages } from "gt-react";
import { Fragment } from "react";

import {
  resolveSidebarRowLayout,
  DEFAULT_SIDEBAR_ROW_LAYOUT,
  isDefaultSidebarRowLayout,
  type SidebarRowItemId,
  type SidebarRowLayout,
  storedSidebarRowLayout,
} from "~/components/sidebar/sidebarRowLayout";
import {
  Menu,
  MenuCheckboxItem,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
} from "~/components/ui/menu";
import { buildSidebarThreadMenuItems as buildThreadMenuItems } from "~/components/threadActionMenu.logic";
import { localSidebarRowLayoutSetAt } from "~/hooks/useDefaultTheme";
import { getClientSettings, updateClientSettings, useClientSettings } from "~/hooks/useSettings";
import type { MessageResolver } from "~/i18n/messages";
import { appAtomRegistry } from "~/rpc/atomRegistry";

import { readPreviewShown, usePreviewShown, writePreviewShown } from "../preview/previewShown";
import { setItemShown, showsItem } from "./cardDisplay.logic";

type Point = { readonly x: number; readonly y: number };

const openMenuAtom = Atom.make<{ readonly open: boolean; readonly at: Point }>({
  open: false,
  at: { x: 0, y: 0 },
}).pipe(Atom.keepAlive);

const openCardDisplayMenu = (at: Point) => appAtomRegistry.set(openMenuAtom, { open: true, at });

/**
 * Threads and folders have menus of their own; this one is for the room around them.
 */
export function onSidebarContextMenu(event: React.MouseEvent) {
  if (event.defaultPrevented || !(event.target instanceof Element)) return;
  if (event.target.closest("[data-sidebar-row], [data-thread-item], button, a, input")) return;
  event.preventDefault();
  openCardDisplayMenu({ x: event.clientX, y: event.clientY });
}

const GROUPS = [
  {
    label: msg("Workspace"),
    items: [
      { id: "projectIcon", label: msg("Project icon") },
      { id: "projectName", label: msg("Project name") },
      { id: "branch", label: msg("Branch and worktree") },
      { id: "environment", label: msg("Environment") },
    ],
  },
  {
    label: msg("Links"),
    items: [
      { id: "issues", label: msg("Linked issues") },
      { id: "pullRequest", label: msg("Pull request") },
    ],
  },
  {
    label: msg("Agent"),
    items: [
      { id: "preview", label: msg("Latest message") },
      { id: "time", label: msg("Time") },
      { id: "agents", label: msg("Provider") },
      { id: "subagents", label: msg("Running subagents") },
      { id: "terminals", label: msg("Running terminals") },
    ],
  },
] as const satisfies ReadonlyArray<{
  readonly label: string;
  readonly items: ReadonlyArray<{
    readonly id: SidebarRowItemId | "preview";
    readonly label: string;
  }>;
}>;

/** The folder heading names the project, and folder rows always show the time. */
const NOT_IN_FOLDERS = new Set<string>(["projectIcon", "projectName", "time"]);
/** What a folder row fits without its details line. */
const ON_ONE_LINE = new Set<string>(["preview", "issues", "terminals"]);

function saveLayout(layout: SidebarRowLayout) {
  updateClientSettings({
    sidebarRowLayout: storedSidebarRowLayout(layout),
    sidebarRowLayoutSetAt: localSidebarRowLayoutSetAt(),
  });
}

const isDisabled = (id: string, folders: boolean, details: boolean) =>
  folders && !details && !ON_ONE_LINE.has(id);

export const CARD_DISPLAY_SETTINGS_ACTION = "addon:card-display:settings" as const;
type CardDisplayId = `addon:card-display:${string}`;
export const isCardDisplayAction = (id: string): id is CardDisplayId =>
  id.startsWith("addon:card-display:");
type CardDisplayEntry = ContextMenuItem<CardDisplayId>;

/** The items as the settings have them now; each pick changes one and lists them again. */
function cardDisplayEntries(resolve: MessageResolver): CardDisplayEntry[] {
  const settings = getClientSettings();
  const layout = resolveSidebarRowLayout(settings.sidebarRowLayout);
  const folders = settings.boringSidebarEnabled;
  const details = settings.boringSidebarMultilineRows;
  const previewShown = readPreviewShown();
  const picks = (change: () => void) => () => {
    change();
    return cardDisplayEntries(resolve);
  };
  return [
    ...(folders
      ? [
          {
            id: "addon:card-display:details" as const,
            label: resolve(msg("Details line")),
            checked: details,
            onPick: picks(() => {
              void updateClientSettings({ boringSidebarMultilineRows: !details });
            }),
          },
        ]
      : []),
    ...GROUPS.flatMap((group, groupIndex) =>
      group.items
        .filter(({ id }) => !(folders && NOT_IN_FOLDERS.has(id)))
        .map(({ id, label }, index): CardDisplayEntry => {
          const shown = id === "preview" ? previewShown : showsItem(layout, id);
          return {
            id: `addon:card-display:${id}`,
            label: resolve(label),
            checked: shown,
            disabled: isDisabled(id, folders, details),
            separatorBefore: index === 0 && (groupIndex > 0 || folders),
            onPick: picks(() => {
              if (id === "preview") writePreviewShown(!shown);
              else saveLayout(setItemShown(layout, id, !shown));
            }),
          };
        }),
    ),
    {
      id: "addon:card-display:reset",
      label: resolve(msg("Reset to default")),
      disabled: isDefaultSidebarRowLayout(layout) && previewShown,
      separatorBefore: true,
      onPick: picks(resetCardDisplay),
    },
    { id: CARD_DISPLAY_SETTINGS_ACTION, label: resolve(msg("Arrange in Settings…")) },
  ];
}

/** T3's thread menu with ours as a submenu at its end. */
export const buildSidebarThreadMenuItems = (
  state: Parameters<typeof buildThreadMenuItems>[0],
  resolve: MessageResolver,
) => [
  ...buildThreadMenuItems(state, resolve),
  {
    id: "addon:card-display:menu" as const,
    label: resolve(msg("Card display")),
    separatorBefore: true,
    // Read on each opening, which may follow a change
    get children() {
      return cardDisplayEntries(resolve);
    },
  },
];

function resetCardDisplay() {
  saveLayout(DEFAULT_SIDEBAR_ROW_LAYOUT);
  writePreviewShown(true);
}

export function CardDisplayMenu() {
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const { open, at } = useAtomValue(openMenuAtom);
  const layout = resolveSidebarRowLayout(
    useClientSettings((settings) => settings.sidebarRowLayout),
  );
  const folders = useClientSettings((settings) => settings.boringSidebarEnabled);
  const details = useClientSettings((settings) => settings.boringSidebarMultilineRows);
  const [previewShown, setPreviewShown] = usePreviewShown();
  const isDefault = isDefaultSidebarRowLayout(layout) && previewShown;

  return (
    <Menu
      open={open}
      onOpenChange={(next) => appAtomRegistry.set(openMenuAtom, { open: next, at })}
    >
      <MenuPopup
        aria-label={gt`Card display`}
        align="start"
        side="bottom"
        sideOffset={0}
        anchor={{ getBoundingClientRect: () => new DOMRect(at.x, at.y, 0, 0) }}
      >
        {folders ? (
          <>
            <MenuCheckboxItem
              closeOnClick={false}
              checked={details}
              onCheckedChange={(checked) =>
                updateClientSettings({ boringSidebarMultilineRows: checked })
              }
            >
              <T>Details line</T>
            </MenuCheckboxItem>
            <MenuSeparator />
          </>
        ) : null}
        {GROUPS.map((group) => (
          <Fragment key={group.label}>
            <MenuGroup>
              <MenuGroupLabel inset>{m(group.label)}</MenuGroupLabel>
              {group.items.map(({ id, label }) =>
                folders && NOT_IN_FOLDERS.has(id) ? null : (
                  <MenuCheckboxItem
                    key={id}
                    closeOnClick={false}
                    disabled={isDisabled(id, folders, details)}
                    checked={id === "preview" ? previewShown : showsItem(layout, id)}
                    onCheckedChange={(checked) => {
                      if (id === "preview") setPreviewShown(checked);
                      else saveLayout(setItemShown(layout, id, checked));
                    }}
                  >
                    {m(label)}
                  </MenuCheckboxItem>
                ),
              )}
            </MenuGroup>
          </Fragment>
        ))}
        <MenuSeparator />
        <MenuItem inset disabled={isDefault} closeOnClick={false} onClick={resetCardDisplay}>
          <T>Reset to default</T>
        </MenuItem>
        <MenuItem inset onClick={() => void navigate({ to: "/settings/appearance" })}>
          <T>Arrange in Settings…</T>
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
