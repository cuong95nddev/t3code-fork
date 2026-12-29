import { useGT } from "gt-react";
import { Globe2, PlusIcon, TerminalSquare } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "~/components/ui/menu";

/** What can be opened as a tab beside the chat; the rest is in the right panel. `undefined` where the thread cannot have one. */
export interface CenterAddActions {
  readonly browser: (() => void) | undefined;
  readonly terminal: (() => void) | undefined;
}

export function CenterAddMenu({ actions }: { readonly actions: CenterAddActions }) {
  const gt = useGT();
  const items = [
    { label: gt`Browser`, Icon: Globe2, add: actions.browser },
    { label: gt`Terminal`, Icon: TerminalSquare, add: actions.terminal },
  ];
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            aria-label={gt`Open in a new tab`}
            className="shrink-0 [-webkit-app-region:no-drag]"
            size="icon-xs"
            variant="ghost-muted"
          />
        }
      >
        <PlusIcon className="size-3.5" />
      </MenuTrigger>
      <MenuPopup align="start" side="bottom" sideOffset={6}>
        {items.map(({ label, Icon, add }) => (
          <MenuItem key={label} disabled={add === undefined} onClick={() => add?.()}>
            <Icon />
            {label}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}
