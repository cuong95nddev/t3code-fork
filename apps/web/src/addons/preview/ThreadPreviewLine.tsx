import { useAtomValue } from "@effect/atom-react";

import { ActivityShimmerOverlay } from "~/components/chat/TimelineRowParts";
import { observeVisibleAnimation } from "~/lib/visibleAnimation";

import { threadPreviewAtom } from "./threadPreview";

/** The line's room in a card, in px at the 16px default: its height and the gap above. */
export const THREAD_PREVIEW_LINE_PX = 18;

/** Off-screen rows keep the room but read nothing. A light sweeps over the words of a busy agent. */
export function ThreadPreviewLine(props: {
  readonly threadKey: string;
  readonly read: boolean;
  readonly busy: boolean;
}) {
  return (
    <div
      ref={props.read && props.busy ? observeVisibleAnimation : undefined}
      className="relative mt-0.5 h-4 min-w-0 truncate text-secondary-label text-xs"
    >
      {props.read ? <Words threadKey={props.threadKey} busy={props.busy} /> : null}
    </div>
  );
}

function Words(props: { readonly threadKey: string; readonly busy: boolean }) {
  const words = useAtomValue(threadPreviewAtom(props.threadKey));
  return (
    <>
      <span dir="auto">{words}</span>
      {props.busy && words ? (
        <ActivityShimmerOverlay className="truncate">
          <span dir="auto">{words}</span>
        </ActivityShimmerOverlay>
      ) : null}
    </>
  );
}
