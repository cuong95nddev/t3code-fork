const MAX = 300;

const hasWords = (line: string) => /[\p{L}\p{N}]/u.test(line);

/** `line` without its list, quote and heading marks, emphasis, code ticks and link targets. */
function plain(line: string): string {
  return line
    .trim()
    .replace(/^(?:(?:[#>+|*-]+|\d+[.)])\s+)+/, "")
    .replace(/[|\s]+$/, "")
    .replace(/\[([^[\]]+)\]\([^()\s]*\)/g, "$1")
    .replace(/\*\*|__|`/g, "");
}

/** The last paragraph of `text` with words in it, as one line. */
export function lastWords(text: string): string | null {
  const paragraph: string[] = [];
  const lines = text.split("\n");
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = plain(lines[index] ?? "");
    if (hasWords(line)) paragraph.unshift(line);
    else if (paragraph.length > 0) break;
  }
  if (paragraph.length === 0) return null;
  const line = paragraph.join(" ");
  return line.length > MAX ? `${line.slice(0, MAX)}…` : line;
}

/** Also from an earlier turn: a new message should not blank the line while the agent thinks. */
export function latestReply(
  messages: ReadonlyArray<{ readonly role: string; readonly text: string }>,
): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "assistant") continue;
    const words = lastWords(message.text);
    if (words !== null) return words;
  }
  return null;
}
