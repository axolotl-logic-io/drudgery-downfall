import { describe, expect, test } from "vitest";
import config from "../../next.config.ts";

describe("the Next.js development config", () => {
  test("keeps agent rules and upgrade reminders off", () => {
    expect(config).toMatchObject({
      agentRules: false,
      experimental: { agentUpgrade: false },
    });
  });
});
