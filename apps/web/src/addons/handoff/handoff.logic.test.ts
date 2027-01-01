import { MessageId } from "@t3tools/contracts/baseSchemas";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import {
  autoHandoffRun,
  autoLimit,
  handoffDispatchMode,
  handoffFolder,
  handoffPath,
  queuedContinue,
} from "./handoff.logic";

describe("handoff", () => {
  it("steers a running agent, but waits behind messages already queued", () => {
    expect(handoffDispatchMode([{ status: "running" }], true)).toBe("steer");
    expect(handoffDispatchMode([{ status: "running" }], false)).toBe("queue");
    expect(handoffDispatchMode([{ status: "completed" }], true)).toBe("queue");
    expect(handoffDispatchMode([{ status: "running" }, { status: "queued" }], true)).toBe("queue");
  });

  it("finds its own queued message, not a queued /clear", () => {
    const own = { status: "queued", userMessageId: MessageId.make("handoff-continue-1") } as const;
    const clear = { status: "queued", userMessageId: MessageId.make("1") } as const;
    expect(queuedContinue([clear])).toBeUndefined();
    expect(queuedContinue([clear, own])).toBe(own);
    expect(queuedContinue([{ ...own, status: "running" }])).toBeUndefined();
  });

  it("hands off by itself only a running agent, on usage of its own", () => {
    const startedAt = DateTime.makeUnsafe("2026-12-29T10:00:00Z");
    const running = { status: "running", startedAt } as const;
    const usage = { percentage: 80, updatedAt: "2026-12-29T10:05:00Z" };
    expect(autoHandoffRun([running], usage, 80)).toBe(running);
    expect(autoHandoffRun([running], usage, 81)).toBeUndefined();
    expect(autoHandoffRun([running], null, 80)).toBeUndefined();
    expect(autoHandoffRun([{ status: "completed", startedAt }], usage, 80)).toBeUndefined();
    // Left over from the conversation before a handoff
    const old = { ...usage, updatedAt: "2026-12-29T09:59:00Z" };
    expect(autoHandoffRun([running], old, 80)).toBeUndefined();
    const queued = {
      status: "queued",
      startedAt: null,
      userMessageId: MessageId.make("handoff-continue-1"),
    } as const;
    expect(autoHandoffRun([running, queued], usage, 80)).toBeUndefined();
  });

  it("keeps Auto's limit clear of what a fresh conversation starts with", () => {
    expect([null, 5, 70].map(autoLimit)).toEqual([80, 50, 70]);
  });

  it("keeps the file inside the workspace", () => {
    expect(handoffFolder("./docs/handoffs/")).toBe("docs/handoffs");
    for (const folder of ["", "/tmp", "~/x", "C:\\x", "a/../../b", "a`b"]) {
      expect(handoffFolder(folder)).toBe(".handoffs");
    }
    expect(
      handoffPath("docs", new Date("2026-12-29T03:04:05Z"), "53da948f-6643-4d62-ad81-35599e78df4b"),
    ).toBe("docs/2026-12-29-030405-9e78df4b.md");
  });
});
