import { expect, it } from "vite-plus/test";

import { lastWords, latestReply } from "./lastWords";

it("takes the last paragraph with words, without its Markdown", () => {
  expect(
    lastWords("# Done\n\nFirst.\n\n- See **the** `a.rs` in\n- [docs](https://x.y/z)\n\n---\n"),
  ).toBe("See the a.rs in docs");
  expect(lastWords("1. Lưu ý: xong")).toBe("Lưu ý: xong");
  expect(lastWords("2026 was fine")).toBe("2026 was fine");
  expect(lastWords("```\n```")).toBeNull();
});

it("keeps the earlier reply while a new turn has said nothing", () => {
  expect(
    latestReply([
      { role: "assistant", text: "Earlier" },
      { role: "user", text: "Next" },
      { role: "assistant", text: "" },
    ]),
  ).toBe("Earlier");
  expect(latestReply([{ role: "user", text: "Hi" }])).toBeNull();
});
