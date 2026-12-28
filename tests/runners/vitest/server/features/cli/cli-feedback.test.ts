import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, test } from "vitest";
import { z } from "zod";
import { withOwnDatabase } from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import {
  drudgery,
  signInToCli,
  withCliSite,
} from "#tests/runners/vitest/server/features/cli/cli-site-test-kit.ts";
import { makeAdmin } from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import type { Printed } from "#tests/runners/vitest/shared/program-test-kit.ts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { feedback } from "@/server/shared/db/tables/feedback.ts";
import { users } from "@/server/shared/db/tables/users.ts";

withOwnDatabase("cli_feedback");
const site = withCliSite();

const ANY_ACCESS = 0o077;
const EXPORTS_PER_HOUR = 5;
const FEEDBACK_SHOWN = 100;
const FILE = z.object({
  explanation: z.object({ fields: z.record(z.string(), z.string()) }),
  exportedAt: z.string(),
  accountId: z.string().optional(),
  feedback: z.array(z.record(z.string(), z.unknown())),
  complete: z.literal(true),
});

async function savedFile(file: string): Promise<z.infer<typeof FILE>> {
  return FILE.parse(JSON.parse(await readFile(file, "utf8")));
}

async function saveFeedback(
  userId: UserId | null,
  text: string,
  day: string,
): Promise<void> {
  await getDb()
    .insert(feedback)
    .values({ userId, text, sentAt: new Date(`${day}T12:00:00Z`) });
}

function exportTo(file: string, ...more: readonly string[]): Promise<Printed> {
  return drudgery("feedback", "export", "--output", file, ...more);
}

afterEach(async () => {
  await getDb().delete(feedback);
});

describe("drudgery feedback export", () => {
  test("saves only the person's own feedback", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    await saveFeedback(ada.id, "Second “idea”\nMore maps", "2026-06-09");
    await saveFeedback(ada.id, "First idea", "2026-06-08");
    await saveFeedback(ben.id, "From Ben", "2026-06-08");
    await saveFeedback(null, "From a visitor", "2026-06-08");
    await signInToCli(site.origin(), ada);
    const file = join(scratchDirectory("cli-feedback"), "mine.json");

    await expect(exportTo(file)).resolves.toStrictEqual({
      status: 0,
      stdout: `Saved to ${file}\n`,
      stderr: "",
    });

    const saved = await savedFile(file);
    expect(saved.accountId).toBe(ada.id);
    expect(saved.feedback).toStrictEqual([
      {
        id: expect.any(String),
        sentAt: "2026-06-08T12:00:00.000Z",
        text: "First idea",
      },
      {
        id: expect.any(String),
        sentAt: "2026-06-09T12:00:00.000Z",
        text: "Second “idea”\nMore maps",
      },
    ]);
    expect(Object.keys(saved.explanation.fields)).toStrictEqual(
      Object.keys(saved.feedback[0] ?? {}),
    );
    // biome-ignore lint/suspicious/noBitwiseOperators: file modes are bits
    expect((await stat(file)).mode & ANY_ACCESS).toBe(0);
  });

  test("saves everyone's feedback only for an admin", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    await getDb()
      .update(users)
      .set({ isTestAccount: true })
      .where(eq(users.id, ben.id));
    await saveFeedback(ben.id, "From Ben", "2026-06-08");
    await saveFeedback(null, "From a visitor", "2026-06-09");
    const folder = scratchDirectory("cli-feedback-all");
    const file = join(folder, "all.json");

    await signInToCli(site.origin(), ada);
    await expect(exportTo(file, "--all")).resolves.toStrictEqual({
      status: 1,
      stdout: "",
      stderr: "Only admins can do this.\n",
    });
    await expect(readdir(folder)).resolves.toStrictEqual([]);

    await makeAdmin(ada.id);
    await signInToCli(site.origin(), ada);
    await expect(exportTo(file, "--all")).resolves.toMatchObject({ status: 0 });

    const saved = await savedFile(file);
    expect(saved.accountId).toBeUndefined();
    expect(saved.feedback).toMatchObject([
      { userId: ben.id, isTestAccount: true, text: "From Ben" },
      { userId: null, isTestAccount: null, text: "From a visitor" },
    ]);
    expect(Object.keys(saved.explanation.fields)).toStrictEqual(
      Object.keys(saved.feedback[0] ?? {}),
    );
    expect(JSON.stringify(saved)).not.toContain(ben.email);
  });

  test("refuses everyone's feedback once the account is no longer an admin", async () => {
    const ada = await testUser();
    await makeAdmin(ada.id);
    await signInToCli(site.origin(), ada);
    await getDb()
      .update(users)
      .set({ isAdmin: false })
      .where(eq(users.id, ada.id));
    const file = join(scratchDirectory("cli-feedback-former"), "all.json");

    await expect(exportTo(file, "--all")).resolves.toMatchObject({
      status: 1,
      stderr: "Only admins can do this.\n",
    });
  });

  test("limits how many exports an account can run in an hour", async () => {
    await signInToCli(site.origin(), await testUser());
    const folder = scratchDirectory("cli-feedback-limit");
    const statuses: number[] = [];
    for (let run = 0; run <= EXPORTS_PER_HOUR; run += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: one account runs one export at a time
      const { status } = await exportTo(join(folder, `${run}.json`));
      statuses.push(status);
    }

    expect(statuses).toStrictEqual([0, 0, 0, 0, 0, 1]);
  });
});

describe("drudgery feedback read", () => {
  test("shows only the person's own feedback, newest first", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    await saveFeedback(ada.id, "First idea", "2025-01-02");
    await saveFeedback(ada.id, "Second idea\nSent: never", "2026-06-09");
    await saveFeedback(ben.id, "From Ben", "2026-06-08");
    await saveFeedback(null, "From a visitor", "2026-06-08");
    await signInToCli(site.origin(), ada);

    await expect(drudgery("feedback", "read")).resolves.toStrictEqual({
      status: 0,
      stdout: `From any time

Sent: 2026-06-09T12:00:00.000Z
Account: ${ada.id}
Feedback:
  Second idea
  Sent: never

Sent: 2025-01-02T12:00:00.000Z
Account: ${ada.id}
Feedback:
  First idea
`,
      stderr: "",
    });
  });

  test("shows everyone's feedback only to an admin", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    await saveFeedback(ada.id, "From Ada", "2026-06-08");
    await saveFeedback(ben.id, "From Ben", "2026-06-08");
    await saveFeedback(null, "From a visitor", "2026-06-08");
    await getDb()
      .update(users)
      .set({ isTestAccount: true })
      .where(eq(users.id, ben.id));
    await signInToCli(site.origin(), ada);
    await expect(drudgery("feedback", "read", "--all")).resolves.toStrictEqual({
      status: 1,
      stdout: "",
      stderr: "Only admins can do this.\n",
    });

    await makeAdmin(ada.id);
    await signInToCli(site.origin(), ada);
    const usual = await drudgery("feedback", "read", "--all");
    expect(usual.stdout).toContain(
      "From any time, with admins, without test accounts",
    );
    expect(usual.stdout).toContain("From Ada");
    expect(usual.stdout).toContain("Account: signed out");
    expect(usual.stdout).not.toContain("From Ben");

    const { stdout } = await drudgery(
      "feedback",
      "read",
      "--all",
      "--include-tests",
      "--exclude-admins",
    );
    expect(stdout).toContain(`Account: ${ben.id} (test account)`);
    expect(stdout).toContain("From a visitor");
    expect(stdout).not.toContain("From Ada");
  });

  test("starts on the day that the person chose", async () => {
    const ada = await testUser();
    await saveFeedback(ada.id, "Before", "2026-06-07");
    await saveFeedback(ada.id, "After", "2026-06-08");
    await signInToCli(site.origin(), ada);

    const { stdout } = await drudgery("feedback", "read", "--since", "2d");
    expect(stdout).toContain("Since 2026-06-08 (UTC)\n");
    expect(stdout).toContain("After");
    expect(stdout).not.toContain("Before");
    await expect(
      drudgery("feedback", "read", "--since", "2026-06-11"),
    ).resolves.toMatchObject({
      status: 1,
      stderr:
        "--since takes a date such as 2026-06-01, or a number of days such as 30d. It can't be in the future.\n",
    });
  });

  test("says when there is more than it shows, or nothing", async () => {
    const ada = await testUser();
    await signInToCli(site.origin(), ada);
    const none = await drudgery("feedback", "read");
    expect(none.stdout).toBe("From any time\n\nNone.\n");

    await getDb()
      .insert(feedback)
      .values(
        Array.from({ length: FEEDBACK_SHOWN + 1 }, () => ({
          userId: ada.id,
          text: "Idea",
        })),
      );
    const { stdout } = await drudgery("feedback", "read");
    expect(stdout).toContain(
      "These are the latest 100 of 101. To save every one, run: drudgery feedback export\n",
    );
  });
});
