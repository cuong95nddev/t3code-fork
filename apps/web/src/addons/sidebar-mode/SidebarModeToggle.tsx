import { T, useGT } from "gt-react";
import { FolderIcon, ListIcon } from "lucide-react";

import { Toggle, ToggleGroup } from "~/components/ui/toggle-group";
import { updateClientSettings, useClientSettings } from "~/hooks/useSettings";

/** T3's own folder sidebar, which its settings keep under Labs as "Boring sidebar". */
export function SidebarModeToggle() {
  const gt = useGT();
  const folders = useClientSettings((settings) => settings.boringSidebarEnabled);
  return (
    // On touch, clears the header buttons' touch targets, which reach below them.
    <div className="mt-1 px-2 not-pointer-fine:mt-4">
      <ToggleGroup
        aria-label={gt`Sidebar view`}
        className="w-full *:flex-1"
        value={[folders ? "projects" : "threads"]}
        onValueChange={([mode]) => {
          if (mode) updateClientSettings({ boringSidebarEnabled: mode === "projects" });
        }}
      >
        <Toggle value="threads">
          <ListIcon aria-hidden />
          <T>Threads</T>
        </Toggle>
        <Toggle value="projects">
          <FolderIcon aria-hidden />
          <T>Projects</T>
        </Toggle>
      </ToggleGroup>
    </div>
  );
}
