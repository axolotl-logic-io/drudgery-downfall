import { describe, expect, test } from "vitest";
import { ERROR_MESSAGE_MAX } from "@/constants/features/analytics/analytics.ts";
import { cleanText } from "@/util/features/analytics/clean-text.ts";

describe(cleanText, () => {
  test.each([
    ['Unexpected token in "call my doctor"', "Unexpected token in [text]"],
    ['Bad "he said "stop" twice" here', "Bad [text] here"],
    ['Cut off "call my doc', "Cut off [text]"],
    ["No task named 'don't forget' found", "No task named [text] found"],
    ["No task named `buy milk`", "No task named [text]"],
    ["Couldn't read “my secret”", "Couldn't read [text]"],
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
});
