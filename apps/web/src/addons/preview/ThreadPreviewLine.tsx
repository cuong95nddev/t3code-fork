import { useAtomValue } from "@effect/atom-react";

import { threadPreviewAtom } from "./threadPreview";

/** The line's room in a card, in px at the 16px default: its height and the gap above. */
export const THREAD_PREVIEW_LINE_PX = 18;

/** Off-screen rows keep the room but read nothing. */
export function ThreadPreviewLine(props: { readonly threadKey: string; readonly read: boolean }) {
  return (
    <div className="mt-0.5 h-4 min-w-0 truncate text-secondary-label text-xs">
      {props.read ? <Words threadKey={props.threadKey} /> : null}
    </div>
  );
}

function Words(props: { readonly threadKey: string }) {
  return <span dir="auto">{useAtomValue(threadPreviewAtom(props.threadKey))}</span>;
}
