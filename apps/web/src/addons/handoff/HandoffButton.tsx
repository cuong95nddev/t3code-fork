import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
  type AtomCommandResult,
} from "@t3tools/client-runtime/state/runtime";
import {
  CommandId,
  MessageId,
  type EnvironmentId,
  type ThreadId,
} from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2Run } from "@t3tools/contracts/orchestrationV2";
import type { RuntimeMode } from "@t3tools/contracts/providerPolicy";
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { useGT, useMessages } from "gt-react";
import { ChevronDownIcon, ForwardIcon } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";

import { Button } from "~/components/ui/button";
import { DraftInput } from "~/components/ui/draft-input";
import { Group, GroupSeparator } from "~/components/ui/group";
import { Label } from "~/components/ui/label";
import { Popover, PopoverPopup, PopoverTrigger } from "~/components/ui/popover";
import { Switch } from "~/components/ui/switch";
import { toastManager } from "~/components/ui/toast";
import { Toggle, ToggleGroup } from "~/components/ui/toggle-group";
import { getLocalStorageItem, setLocalStorageItem, useLocalStorage } from "~/hooks/useLocalStorage";
import { useFormattingLocale } from "~/i18n/I18nProvider";
import { formatContextWindowTokens } from "~/lib/contextWindow";
import { newMessageId } from "~/lib/utils";
import { threadEnvironment } from "~/state/threads";
import { useOrchestrationCommand } from "~/state/use-orchestration-command";
import { DEFAULT_INTERACTION_MODE } from "~/types";

import {
  autoHandoffRun,
  autoLimit,
  CONTINUE_ID_PREFIX,
  continueRequest,
  DEFAULT_AUTO_LIMIT,
  DEFAULT_HANDOFF_FOLDER,
  handoffDispatchMode,
  handoffFolder,
  handoffPath,
  handoffRequest,
  parseLimit,
  queuedContinue,
} from "./handoff.logic";

const Settings = Schema.Struct({
  // Absent in settings saved before Auto
  mode: Schema.optional(Schema.Literals(["manual", "auto"])),
  limit: Schema.NullOr(Schema.Number),
  goesOn: Schema.Boolean,
  folder: Schema.String,
});
const DEFAULT_SETTINGS: typeof Settings.Type = {
  limit: null,
  goesOn: true,
  folder: DEFAULT_HANDOFF_FOLDER,
};
/** Handoffs written with "Continue automatically" off, by thread, until the user goes on. */
const Waiting = Schema.Record(Schema.String, Schema.String);
const NONE_WAITING: typeof Waiting.Type = {};

/** The last run Auto handed off, by thread: once per run, also over a reload or with two tabs open. */
const AUTO_CLAIMS_KEY = "t3code-addons:handoff-auto";
const AutoClaims = Schema.Record(Schema.String, Schema.String);

function claimAutoHandoff(threadId: ThreadId, runId: string): boolean {
  try {
    const claims = getLocalStorageItem(AUTO_CLAIMS_KEY, AutoClaims) ?? {};
    if (claims[threadId] === runId) return false;
    setLocalStorageItem(AUTO_CLAIMS_KEY, { ...claims, [threadId]: runId }, AutoClaims);
    return true;
  } catch {
    // Without the record it could hand off again and again
    return false;
  }
}

export interface HandoffTarget {
  readonly available: boolean;
  readonly planMode: boolean;
  readonly contextWindow: ContextWindowSnapshot | null;
}

export function HandoffButton({
  environmentId,
  threadId,
  runs,
  canSteer,
  runtimeMode,
  planMode,
  available,
  contextWindow,
}: HandoffTarget & {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId | null;
  readonly runs: ReadonlyArray<OrchestrationV2Run>;
  readonly canSteer: boolean;
  readonly runtimeMode: RuntimeMode;
}) {
  const gt = useGT();
  const m = useMessages();
  const locale = useFormattingLocale();
  const ids = useId();
  const [settings, setSettings] = useLocalStorage(
    "t3code-addons:handoff",
    DEFAULT_SETTINGS,
    Settings,
  );
  const [waiting, setWaiting] = useLocalStorage(
    "t3code-addons:handoff-waiting",
    NONE_WAITING,
    Waiting,
  );
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const startTurn = useOrchestrationCommand(threadEnvironment.startTurn, { reportFailure: false });

  const cancelQueuedRun = useOrchestrationCommand(threadEnvironment.cancelQueuedRun, {
    reportFailure: false,
  });

  const next = queuedContinue(runs);
  const held = next?.queueHeld === true;
  const handingOff = sending || (next !== undefined && !held);
  const disabled = !available || threadId === null || handingOff;
  const waitingPath = threadId === null ? undefined : waiting[threadId];
  const percentage =
    contextWindow?.usedPercentage == null ? null : Math.round(contextWindow.usedPercentage);
  const auto = settings.mode === "auto";
  const goesOn = auto || settings.goesOn;
  const limit = auto ? autoLimit(settings.limit) : settings.limit;
  const overLimit = percentage !== null && limit !== null && percentage >= limit;

  const send = async (
    parts: ReadonlyArray<{ text: string; fresh: boolean }>,
    autoRun?: OrchestrationV2Run,
  ) => {
    let messages = parts;
    if (threadId === null || inFlight.current) return false;
    inFlight.current = true;
    setSending(true);
    const fail = (failure: Extract<AtomCommandResult<unknown, unknown>, { _tag: "Failure" }>) => {
      if (isAtomCommandInterrupted(failure)) return;
      toastManager.add({
        type: "error",
        title: gt`Could not hand off`,
        description: thrownErrorMessage(squashAtomCommandFailure(failure), m) ?? undefined,
      });
    };
    // A stopped handoff left its second half waiting; this one takes its place.
    if (next !== undefined) {
      const cancelled = await cancelQueuedRun({
        environmentId,
        input: { threadId, runId: next.id },
      });
      if (cancelled._tag === "Failure") {
        fail(cancelled);
        messages = [];
      }
    }
    let mode = handoffDispatchMode(
      runs.filter((run) => run !== next),
      canSteer,
    );
    let sent = messages.length > 0;
    for (const { text, fresh } of messages) {
      const result = await startTurn({
        environmentId,
        input: {
          // Another app with the thread open can hand off the same run; the server takes one of each.
          ...(autoRun === undefined
            ? {}
            : {
                commandId: CommandId.make(
                  `handoff-auto:${autoRun.id}:${fresh ? "continue" : "request"}`,
                ),
              }),
          threadId,
          message: {
            messageId: fresh
              ? MessageId.make(`${CONTINUE_ID_PREFIX}${newMessageId()}`)
              : newMessageId(),
            role: "user",
            text,
            attachments: [],
          },
          runtimeMode,
          interactionMode: DEFAULT_INTERACTION_MODE,
          dispatchMode: fresh ? "queue" : mode,
          ...(fresh ? { freshContext: true } : {}),
        },
      });
      mode = "queue";
      if (result._tag === "Failure") {
        sent = false;
        fail(result);
        break;
      }
    }
    inFlight.current = false;
    setSending(false);
    return sent;
  };

  const handOff = async (autoRun?: OrchestrationV2Run) => {
    if (disabled || threadId === null) return;
    // The run's own time, so that apps handing off the same run name the same file
    const at = autoRun?.startedAt ? DateTime.toDateUtc(autoRun.startedAt) : new Date();
    const path = handoffPath(settings.folder, at, threadId);
    const request = { text: handoffRequest(path, goesOn), fresh: false };
    if (goesOn) {
      await send([request, { text: continueRequest(path), fresh: true }], autoRun);
    } else if (await send([request])) {
      setWaiting((current) => ({ ...current, [threadId]: path }));
    }
  };

  // A handoff goes on in the default mode, which would carry out a plan nobody approved.
  const autoRunId =
    auto && limit !== null && !disabled && !planMode
      ? autoHandoffRun(
          runs,
          contextWindow === null || percentage === null
            ? null
            : { percentage, updatedAt: contextWindow.updatedAt },
          limit,
        )?.id
      : undefined;
  const autoHandOff = useEffectEvent((runId: string) => {
    const run = runs.find(({ id }) => id === runId);
    if (threadId !== null && run && claimAutoHandoff(threadId, runId)) void handOff(run);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Sends the server a command when the usage it reports crosses the limit; no user action or render output carries that.
  useEffect(() => {
    if (autoRunId !== undefined) autoHandOff(autoRunId);
  }, [autoRunId]);

  const goOn = async () => {
    if (disabled || threadId === null || waitingPath === undefined) return;
    if (!(await send([{ text: continueRequest(waitingPath), fresh: true }]))) return;
    setWaiting(({ [threadId]: _done, ...rest }) => rest);
    setOpen(false);
  };

  const label = handingOff ? gt`Handing off…` : auto ? gt`Auto handoff` : gt`Handoff`;

  return (
    <Group className="shrink-0" data-addon-handoff={handingOff ? "busy" : held ? "held" : "ready"}>
      <Button
        size="sm"
        variant={overLimit ? "warning-outline" : "outline"}
        disabled={disabled}
        aria-label={label}
        onClick={() => void handOff()}
      >
        <ForwardIcon aria-hidden="true" />
        <span className="@max-[480px]/composer-surface:hidden">{label}</span>
        {percentage !== null && !handingOff ? (
          <span className="tabular-nums opacity-70">{percentage}%</span>
        ) : null}
      </Button>
      <GroupSeparator />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              size="icon-sm"
              variant={overLimit ? "warning-outline" : "outline"}
              aria-label={gt`Handoff settings`}
            />
          }
        >
          <ChevronDownIcon aria-hidden="true" />
        </PopoverTrigger>
        <PopoverPopup side="top" align="end" sideOffset={8} width="md">
          <div className="flex flex-col gap-4 text-sm">
            <div className="flex flex-col gap-1">
              <div className="font-medium">{gt`Handoff`}</div>
              <p className="text-muted-foreground text-xs">
                {gt`The agent writes down where it stands, then a fresh conversation in this thread goes on from it.`}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <ToggleGroup
                aria-label={gt`When to hand off`}
                className="w-full *:flex-1"
                value={[auto ? "auto" : "manual"]}
                onValueChange={([mode]) => {
                  if (mode === "manual" || mode === "auto") {
                    setSettings((current) => ({ ...current, mode }));
                  }
                }}
              >
                <Toggle value="manual">{gt`Manual`}</Toggle>
                <Toggle value="auto">{gt`Auto`}</Toggle>
              </ToggleGroup>
              <p className="text-muted-foreground text-xs">
                {auto
                  ? gt`Hands off and goes on by itself when a working agent reaches the limit, while its thread is open.`
                  : gt`Hands off only when you press the button.`}
              </p>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span>{gt`Context used`}</span>
              <span className="text-muted-foreground tabular-nums">
                {contextWindow === null
                  ? "–"
                  : contextWindow.maxTokens == null
                    ? formatContextWindowTokens(contextWindow.usedTokens, locale)
                    : `${formatContextWindowTokens(contextWindow.usedTokens, locale)} / ${formatContextWindowTokens(contextWindow.maxTokens, locale)}`}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor={`${ids}-limit`}>
                {auto ? gt`Hand off from (%)` : gt`Highlight the button from (%)`}
              </Label>
              <DraftInput
                id={`${ids}-limit`}
                size="compact"
                className="w-16"
                inputMode="numeric"
                placeholder={auto ? String(DEFAULT_AUTO_LIMIT) : gt`Off`}
                value={settings.limit === null ? "" : String(limit)}
                onCommit={(value) =>
                  setSettings((current) => ({ ...current, limit: parseLimit(value) }))
                }
              />
            </div>
            {auto ? null : (
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor={`${ids}-goes-on`}>{gt`Continue automatically`}</Label>
                <Switch
                  id={`${ids}-goes-on`}
                  checked={settings.goesOn}
                  onCheckedChange={(next) =>
                    setSettings((current) => ({ ...current, goesOn: next }))
                  }
                />
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor={`${ids}-folder`}>{gt`Save to folder`}</Label>
              <DraftInput
                id={`${ids}-folder`}
                size="compact"
                font="mono"
                className="w-36"
                spellCheck={false}
                value={settings.folder}
                onCommit={(value) =>
                  setSettings((current) => ({ ...current, folder: handoffFolder(value) }))
                }
              />
            </div>
            {held ? (
              <p className="text-muted-foreground text-xs">
                {gt`The last handoff was stopped. Handoff starts it over; the queued message goes on from what was written.`}
              </p>
            ) : null}
            {waitingPath !== undefined ? (
              <Button size="sm" disabled={disabled} onClick={() => void goOn()}>
                {gt`Continue from the last handoff`}
              </Button>
            ) : null}
          </div>
        </PopoverPopup>
      </Popover>
    </Group>
  );
}
