import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createElement } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { openTerminal } from "#tests/runners/vitest/shared/terminal-test-kit.ts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { keepSignIn } from "@/cli/drudgery/features/accounts/sign-in.ts";
import { settingsFolder } from "@/cli/drudgery/shared/settings.ts";
import { Dashboard } from "@/cli/drudgery-dashboard/features/analytics/dashboard.tsx";
import type {
  ErrorCount,
  ErrorReport,
  HealthReport,
  UseReport,
} from "@/domain/features/analytics/reports.ts";
import type { FeedbackList } from "@/domain/features/feedback/feedback-list.ts";
import {
  CLI_ERRORS_PATH,
  CLI_FEEDBACK_PATH,
  CLI_HEALTH_PATH,
  CLI_USAGE_PATH,
  REPORT_PERIOD_PARAMETER,
} from "@/shared/constants/cli.ts";

const SITE = "https://example.test";
const NOW = new Date("2026-06-10T12:00:00Z");
const START = {
  since: "7d",
  includeTests: false,
  excludeAdmins: false,
} as const;
const ERRORS = 40;
const CHART_DATES = /2026-06-03 +2026-06-10/u;
const FULL_BAR = /^40 +█+ *$/mu;
const LAST_ERROR_CHOSEN = /^› .*Broken thing 40$/mu;

function errorCount(number: number): ErrorCount {
  return {
    id: `id-${number}`,
    name: "RangeError",
    operation: "task.add",
    source: "server",
    message: `Broken thing ${number}`,
    count: number,
    accounts: 1,
    firstSeen: "2026-06-09",
    isNew: number === 1,
  };
}

const HEALTH: HealthReport = {
  since: "2026-06-03",
  errorTotals: { all: 57, new: 3 },
  signedInErrors: Array.from({ length: ERRORS }, (_, index) =>
    errorCount(index + 1),
  ),
  signedOutErrors: [],
  failedActions: [],
  slowPages: [
    { route: "/timer", metric: "CLS", value: 0.31, limit: 0.1, loads: 9 },
  ],
};

function reportOn(startsOn: string | null, views: number): UseReport {
  return {
    since: "2026-06-03",
    activeAccounts: [{ startsOn, accounts: 2 }],
    actions: [],
    pages: [{ startsOn, route: "/timer", views, accounts: 2 }],
    fights: [],
  };
}

const CLEAR_SCREEN = "\u001b[2J";
const RIGHT_TO_LEFT = "\u202e";
const ERROR: ErrorReport = {
  id: "id-2",
  name: "RangeError",
  operation: "task.add",
  source: "server",
  message: `${CLEAR_SCREEN}Broken${RIGHT_TO_LEFT} thing 2`,
  firstSeenAt: "2026-06-09T12:00:00Z",
  lastSeenAt: "2026-06-09T12:00:00Z",
  count: 2,
  accounts: 1,
  latest: [],
};

const FEEDBACK: FeedbackList = {
  since: "2026-06-03",
  total: 2,
  feedback: [
    {
      id: "sent-2",
      sentAt: "2026-06-09T12:34:56.000Z",
      userId: "ada",
      isTestAccount: false,
      text: `More maps${CLEAR_SCREEN}\nand a second line`,
    },
    {
      id: "sent-1",
      sentAt: "2026-06-08T12:00:00.000Z",
      userId: null,
      isTestAccount: false,
      text: "From a visitor",
    },
  ],
};

function answerFor({ pathname, searchParams }: URL): object {
  if (pathname === CLI_HEALTH_PATH) {
    return HEALTH;
  }
  if (pathname === CLI_FEEDBACK_PATH) {
    return FEEDBACK;
  }
  if (pathname.startsWith(CLI_ERRORS_PATH)) {
    return ERROR;
  }
  return searchParams.has(REPORT_PERIOD_PARAMETER)
    ? reportOn("2026-06-09", 40)
    : reportOn(null, 40);
}

const site = vi.fn<(url: URL) => Promise<Response>>();

function askedFor(): readonly string[] {
  return site.mock.calls.map(([{ pathname, search }]) => pathname + search);
}

beforeEach(async () => {
  vi.stubEnv("XDG_CONFIG_HOME", scratchDirectory("cli-dashboard"));
  vi.stubEnv("DRUDGERY_SITE", SITE);
  vi.setSystemTime(NOW);
  vi.stubGlobal("fetch", site);
  site.mockReset();
  site.mockImplementation((url) =>
    Promise.resolve(Response.json(answerFor(url))),
  );
  await keepSignIn(SITE, {
    accessToken: "access",
    accessEndsAtMs: Number.MAX_SAFE_INTEGER,
    refreshToken: "refresh",
  });
});

function openDashboard(): ReturnType<typeof openTerminal> {
  return openTerminal(
    createElement(Dashboard, { site: "example.test", start: START }),
  );
}

describe(Dashboard, () => {
  test("shows the main numbers, and a chart of the chosen one", async () => {
    const { screen, press } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("› Active accounts   2");
    });
    expect(screen()).toContain("Last 7 days. Since 2026-06-03 (UTC)");
    expect(screen()).toContain("3 new errors, 57 errors in all");
    expect(screen()).toContain("Active accounts by day");
    expect(screen()).toMatch(CHART_DATES);

    press("down");
    await vi.waitFor(() => {
      expect(screen()).toContain("Page views by day");
    });
    expect(screen()).toMatch(FULL_BAR);
  });

  test("reads the reports again for another time range, test accounts or admins", async () => {
    const { screen, press } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("Updated at");
    });
    press("s");
    await vi.waitFor(() => {
      expect(screen()).toContain("Last 30 days. Since");
    });
    press("s");
    await vi.waitFor(() => {
      expect(screen()).toContain("Active accounts by week");
    });
    press("t");
    await vi.waitFor(() => {
      expect(screen()).toContain("with test accounts");
    });
    expect(askedFor()).toContain(
      `${CLI_USAGE_PATH}?since=90d&period=week&tests=`,
    );
    expect(screen()).toContain("with admins, with test accounts");
    press("a");
    await vi.waitFor(() => {
      expect(screen()).toContain("without admins, with test accounts");
    });
    await vi.waitFor(() => {
      expect(askedFor()).toContain(
        `${CLI_USAGE_PATH}?since=90d&period=week&tests=&no-admins=`,
      );
    });
  });

  test("scrolls the errors, opens one, and comes back to its row", async () => {
    const { screen, press } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("Updated at");
    });
    press("2");
    await vi.waitFor(() => {
      expect(screen()).toContain("1 of 40");
    });
    press("end");
    await vi.waitFor(() => {
      expect(screen()).toMatch(LAST_ERROR_CHOSEN);
    });
    press("enter");
    await vi.waitFor(() => {
      expect(screen()).toContain("Error: RangeError");
    });
    expect(askedFor()).toContain("/api/cli/analytics/errors/id-40");
    // A stranger's text can't clear the screen or reorder it.
    expect(screen()).toContain("Message:  [2JBroken  thing 2");

    press("escape");
    await vi.waitFor(() => {
      expect(screen()).toContain("40 of 40");
    });
  });

  test("goes around the tabs in both directions", async () => {
    const { screen, press } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("Updated at");
    });
    press("left");
    await vi.waitFor(() => {
      expect(screen()).toContain("What people sent, newest first.");
    });
    press("left");
    await vi.waitFor(() => {
      expect(screen()).toContain("Monsters that people fought.");
    });
    expect(screen()).toContain("None.");
    press("1");
    await vi.waitFor(() => {
      expect(screen()).toContain("Active accounts by day");
    });
  });

  test("lists feedback, and opens one in full", async () => {
    const { screen, press } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("Updated at");
    });
    press("8");
    await vi.waitFor(() => {
      expect(screen()).toContain("› 2026-06-09 12:34  account     More maps");
    });
    expect(screen()).toContain("2026-06-08 12:00  signed out  From a visitor");

    press("enter");
    await vi.waitFor(() => {
      expect(screen()).toContain("Account: ada");
    });
    expect(screen()).toContain("  More maps [2J\n  and a second line");
    press("escape");
    await vi.waitFor(() => {
      expect(screen()).toContain("What people sent, newest first.");
    });
    expect(askedFor()).toContain(`${CLI_FEEDBACK_PATH}?since=7d&users=all`);
  });

  test("keeps the numbers when a refresh fails, and says why", async () => {
    const { screen, press } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("Updated at");
    });
    site.mockImplementation(() =>
      Promise.resolve(Response.json({ problem: "limited" }, { status: 429 })),
    );
    press("r");
    await vi.waitFor(() => {
      expect(screen()).toContain("That was too many requests.");
    });
    expect(screen()).toContain("› Active accounts   2");
  });

  test("says how to sign in", async () => {
    vi.stubEnv("XDG_CONFIG_HOME", scratchDirectory("cli-dashboard-new"));
    const { screen } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("drudgery login");
    });
  });

  test("stops its requests when the person quits", async () => {
    const signals: AbortSignal[] = [];
    vi.stubGlobal("fetch", (_url: URL, { signal }: RequestInit) => {
      // A dashboard that an earlier test closed can still get this far.
      if (signal?.aborted === false) {
        signals.push(signal);
      }
      return Promise.withResolvers<Response>().promise;
    });
    const { press, exited } = openDashboard();
    await vi.waitFor(() => {
      expect(signals).toHaveLength(4);
    });
    press("q");
    await exited;
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });

  test("stops on a fault", async () => {
    vi.stubEnv("XDG_CONFIG_HOME", scratchDirectory("cli-dashboard-fault"));
    // Nothing can read a folder as the saved sign-in.
    await mkdir(join(settingsFolder(), "sign-in.json"), { recursive: true });
    await expect(openDashboard().exited).rejects.toThrow("EISDIR");
  });
});
