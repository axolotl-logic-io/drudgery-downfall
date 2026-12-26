import { describe, expect, test } from "vitest";
import { ERROR_MESSAGE_MAX } from "@/shared/constants/analytics.ts";
import { cleanText } from "@/shared/features/analytics/clean-text.ts";

describe(cleanText, () => {
  test.each([
    ['Unexpected token in "call my doctor"', "Unexpected token in [text]"],
    ['Bad "he said "stop" twice" here', "Bad [text] here"],
    ['Cut off "call my doc', "Cut off [text]"],
    ["No task named 'don't forget' found", "No task named [text] found"],
    ["No task named `buy milk`", "No task named [text]"],
    ["Couldn't read “my secret”", "Couldn't read [text]"],
    ["Kein „mein Geheimnis“ da", "Kein [text] da"],
    ["Pas ‹mon secret› là", "Pas [text] là"],
    ["No 「秘密」 here", "No [text] here"],
    ["No user someone%40example.test", "No user [email]"],
    [
      "Invalid time zone specified: America/New_York",
      "Invalid time zone specified: [place]",
    ],
    ["Bad zone America/Argentina/Ushuaia now", "Bad zone [place] now"],
    ["connect ETIMEDOUT 203.0.113.77:443", "connect ETIMEDOUT [address]:443"],
    ["Bad host 2001:db8:85a3::8a2e:370:7334 seen", "Bad host [address] seen"],
    ["Bad host ::1", "Bad host [address]"],
    ["Expected 12:30 in std::vector", "Expected 12:30 in std::vector"],
    ["Failed https://site.test/login?token=abc now", "Failed [url] now"],
    ["Failed /login/link?token=abc", "Failed [url]"],
    ["Sent to someone@example.test today", "Sent to [email] today"],
    ["No row 11111111-1111-4111-8111-111111111111", "No row [id]"],
    ["token=hunter2 refused", "[code] refused"],
    [`Bad ${"ab12".repeat(5)}`, "Bad [code]"],
    ["Call 5551234567", "Call [number]"],
    ["Two\n  lines", "Two lines"],
    [
      "Cannot read properties of undefined",
      "Cannot read properties of undefined",
    ],
  ])("turns %j into %j", (text, cleaned) => {
    expect(cleanText(text)).toBe(cleaned);
  });

  test("keeps no more than the longest message", () => {
    expect(cleanText("word ".repeat(1000))).toHaveLength(ERROR_MESSAGE_MAX);
  });

  test("leaves out a last word that the cut of a long text would split", () => {
    const text = `"${"a".repeat(3985)}" for someone@example.test`;

    expect(cleanText(text)).toBe("[text] for");
  });
});
