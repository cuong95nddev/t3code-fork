import type { ProjectIconOverride } from "@t3tools/contracts/project";
import { deriveProjectIdentity } from "~/projectIdentity";

import { groupIconColor, projectIconColorClassName } from "~/projectIconColors";

/** The name takes its icon's color: the one picked for it, or else the one its initials get. */
export const projectNameColorClassName = (
  icon: ProjectIconOverride | null | undefined,
  name: string,
) =>
  projectIconColorClassName(groupIconColor(icon ?? undefined) ?? deriveProjectIdentity(name).color);
