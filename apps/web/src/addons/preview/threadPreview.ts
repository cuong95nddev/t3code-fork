import { parseScopedThreadKey } from "@t3tools/client-runtime/environment";
import { request } from "@t3tools/client-runtime/rpc";
import { createEnvironmentQueryAtomFamily } from "@t3tools/client-runtime/state/runtime";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import { ORCHESTRATION_V2_WS_METHODS } from "@t3tools/contracts/orchestrationV2";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

import { connectionAtomRuntime } from "~/connection/runtime";
import {
  environmentThreadShells,
  environmentThreadStateAtom,
  runningThreadKeepAliveAtom,
} from "~/state/threads";

import { latestReply } from "./lastWords";

/** The server leaves message text out of thread lists, so an idle thread is read once per turn. */
const savedPreview = createEnvironmentQueryAtomFamily(connectionAtomRuntime, {
  label: "addon-thread-preview",
  staleTimeMs: Number.POSITIVE_INFINITY,
  idleTtlMs: 60 * 60_000,
  execute: (input: { readonly threadId: ThreadId; readonly turn: string }) =>
    request(ORCHESTRATION_V2_WS_METHODS.getThreadProjection, {
      threadId: input.threadId,
      fields: ["messages"],
      acceptPrunedOffWindowMessages: true,
    }).pipe(Effect.map((projection) => latestReply(projection.messages))),
});

/** The agent's latest words in a thread; keeps the previous ones until there are newer. */
export const threadPreviewAtom = Atom.family((threadKey: string) =>
  Atom.make((get): string | null => {
    const previous = Option.getOrNull(get.self<string | null>());
    const ref = parseScopedThreadKey(threadKey);
    if (ref === null) return null;
    const { environmentId, threadId } = ref;
    // Running threads of this machine are already streamed, so reading them costs no request.
    if (get(runningThreadKeepAliveAtom).get(environmentId)?.has(threadId)) {
      const live = get(environmentThreadStateAtom(environmentId, threadId));
      const thread = Option.flatMap(AsyncResult.value(live), (state) => state.data);
      const words = Option.map(thread, ({ messages }) => latestReply(messages));
      return Option.getOrNull(words) ?? previous;
    }
    const run = get(environmentThreadShells.threadShellAtom(ref))?.latestRun;
    if (!run) return previous;
    const turn = `${run.runId}:${run.completedAt ?? ""}`;
    const saved = get(savedPreview({ environmentId, input: { threadId, turn } }));
    return Option.getOrNull(AsyncResult.value(saved)) ?? previous;
  }).pipe(Atom.withLabel(`addon-thread-preview:${threadKey}`)),
);
