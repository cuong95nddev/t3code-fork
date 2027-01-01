import type { OrchestrationV2Run } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";

type Run = Pick<OrchestrationV2Run, "status"> &
  Partial<Pick<OrchestrationV2Run, "id" | "userMessageId" | "queueHeld">>;

/** Marks the message that goes on from a handoff, so a queued `/clear` is not taken for one. */
export const CONTINUE_ID_PREFIX = "handoff-continue-";

const ACTIVE = new Set<Run["status"]>(["preparing", "starting", "running", "waiting"]);

/** The handoff's second half, waiting for the first to end; held once the user stops the agent. */
export function queuedContinue<R extends Run>(runs: ReadonlyArray<R>): R | undefined {
  return runs.find(
    (run) => run.status === "queued" && run.userMessageId?.startsWith(CONTINUE_ID_PREFIX),
  );
}

/**
 * A running agent is told at its next step. With messages already queued the handoff goes behind
 * them, or they would run after it was written and be missing from it.
 */
export function handoffDispatchMode(
  runs: ReadonlyArray<Run>,
  canSteer: boolean,
): "steer" | "queue" {
  const queued = runs.some((run) => run.status === "queued");
  const active = runs.some((run) => ACTIVE.has(run.status));
  return active && canSteer && !queued ? "steer" : "queue";
}

/** Where Auto hands off when no limit is set. */
export const DEFAULT_AUTO_LIMIT = 80;
/**
 * A fresh conversation starts well above zero, with its instructions and tools: 26% was seen on a
 * small model. A limit under that would hand off every fresh conversation again, without end.
 */
const MIN_AUTO_LIMIT = 50;

export const autoLimit = (limit: number | null): number =>
  limit === null ? DEFAULT_AUTO_LIMIT : Math.max(MIN_AUTO_LIMIT, limit);

/**
 * The run Auto hands off now. Only a running agent is: an idle thread that is already full may be
 * done, and opening it must not start work. Usage from before the run started describes the
 * conversation the last handoff left, and would hand off the fresh one straight away.
 */
export function autoHandoffRun<
  R extends Pick<OrchestrationV2Run, "status" | "startedAt"> &
    Partial<Pick<OrchestrationV2Run, "userMessageId">>,
>(
  runs: ReadonlyArray<R>,
  usage: { readonly percentage: number; readonly updatedAt: string } | null,
  limit: number,
): R | undefined {
  if (usage === null || usage.percentage < limit || queuedContinue(runs) !== undefined) {
    return undefined;
  }
  return runs.find(
    (run) =>
      run.status === "running" &&
      run.startedAt !== null &&
      Date.parse(usage.updatedAt) > DateTime.toEpochMillis(run.startedAt),
  );
}

/** A relative folder inside the workspace; anything else falls back to the default. */
export function handoffFolder(value: string): string {
  const folder = value.trim().replace(/^\.\//, "").replace(/\/+$/, "");
  const unsafe =
    folder === "" ||
    /^([/\\~]|[a-z]:)/i.test(folder) ||
    /[`\n]/.test(folder) ||
    folder.split(/[/\\]/).includes("..");
  return unsafe ? DEFAULT_HANDOFF_FOLDER : folder;
}

export const DEFAULT_HANDOFF_FOLDER = ".handoffs";

/** Empty turns the highlight off. */
export function parseLimit(value: string): number | null {
  const limit = Number.parseInt(value, 10);
  return Number.isNaN(limit) ? null : Math.min(100, Math.max(1, limit));
}

/** Named after the thread too, as threads that share a folder can hand off in the same second. */
export function handoffPath(folder: string, at: Date, threadId: string): string {
  const stamp = at.toISOString().slice(0, 19).replace("T", "-").replaceAll(":", "");
  const thread = threadId.replace(/[^0-9a-z]/gi, "").slice(-8);
  return `${handoffFolder(folder)}/${stamp}-${thread}.md`;
}

export function handoffRequest(path: string, goesOn: boolean): string {
  const next = goesOn
    ? "A fresh conversation then goes on from it."
    : "I will go on from it later, in a fresh conversation.";
  // oxlint-disable-next-line t3code/no-untranslated-copy -- the agent reads this, not the user
  return `Hand off this conversation. Finish the step you are on, start nothing new, and write a handoff to \`${path}\` in this workspace: what the task is, what is done, what is left, the decisions taken and why, and the files that matter, so a fresh conversation can go on without this one. Subagents and background tasks still running stop when this conversation ends: wait for those whose results are needed, and list in the handoff any to start again. Do not commit it. Then end your turn. ${next}`;
}

export function continueRequest(path: string): string {
  // oxlint-disable-next-line t3code/no-untranslated-copy -- the agent reads this, not the user
  return `Continue the work from the handoff at \`${path}\`. Read it before anything else. If the file is not there, say so and stop.`;
}
