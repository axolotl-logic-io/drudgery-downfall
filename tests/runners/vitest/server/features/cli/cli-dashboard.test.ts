import { createElement } from "react";
import { describe, expect, test, vi } from "vitest";
import {
  saveAction,
  saveError,
  saveGroup,
  saveView,
  withOwnDatabase,
} from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import {
  signInToCli,
  withCliSite,
} from "#tests/runners/vitest/server/features/cli/cli-site-test-kit.ts";
import { makeAdmin } from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import { openTerminal } from "#tests/runners/vitest/shared/terminal-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { Dashboard } from "@/cli/drudgery-dashboard/features/analytics/dashboard.tsx";
import { getDb } from "@/server/shared/db/client.ts";
import { feedback } from "@/server/shared/db/tables/feedback.ts";

withOwnDatabase("cli_dashboard");
const site = withCliSite();

const CHART_DATES = /2026-06-03 +2026-06-10/u;

function openDashboard(): ReturnType<typeof openTerminal> {
  return openTerminal(
    createElement(Dashboard, {
      site: "example.test",
      initialChoices: { since: "7d", includeTests: false, excludeAdmins: false },
    }),
  );
}

describe(Dashboard, () => {
  test("shows the site's reports, and one error", async () => {
    const admin = await testUser();
    await makeAdmin(admin.id);
    await signInToCli(site.origin(), admin);
    await saveAction(admin.id, "2026-06-09T12:00:00Z");
    await saveView(admin.id, "2026-06-09T12:00:00Z", { route: "/timer" });
    const id = await saveGroup("RangeError", "2026-06-09T12:00:00Z");
    await saveError(id, admin.id, "2026-06-09T12:00:00Z", 3);
    await getDb()
      .insert(feedback)
      .values({ text: "More maps", sentAt: new Date("2026-06-09T12:00:00Z") });

    const { screen, press } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("› Active accounts  1");
    });
    expect(screen()).toContain("1 new error, 1 error in all");
    expect(screen()).toMatch(CHART_DATES);

    press("6");
    await vi.waitFor(() => {
      expect(screen()).toContain("/timer");
    });
    press("8");
    await vi.waitFor(() => {
      expect(screen()).toContain("signed out  More maps");
    });
    press("2");
    await vi.waitFor(() => {
      expect(screen()).toContain("RangeError");
    });
    press("enter");
    await vi.waitFor(() => {
      expect(screen()).toContain(`Account: ${admin.id}`);
    });
  });

  test("tells anyone else that only admins can see it", async () => {
    await signInToCli(site.origin(), await testUser());
    const { screen } = openDashboard();
    await vi.waitFor(() => {
      expect(screen()).toContain("Only admins can do this.");
    });
  });
});
