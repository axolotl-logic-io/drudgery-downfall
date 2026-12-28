import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import {
  saveAction,
  saveError,
  saveGroup,
  saveView,
  withOwnDatabase,
} from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import {
  drudgery,
  signInToCli,
  withCliSite,
} from "#tests/runners/vitest/server/features/cli/cli-site-test-kit.ts";
import {
  EXPORT_FILE,
  type ExportFile,
  makeAdmin,
} from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";

withOwnDatabase("cli_analytics");
const site = withCliSite();

const ANY_ACCESS = 0o077;

async function adminSignedIn(): Promise<User> {
  const admin = await testUser();
  await makeAdmin(admin.id);
  await signInToCli(site.origin(), admin);
  return admin;
}

async function savedExport(file: string): Promise<ExportFile> {
  return EXPORT_FILE.parse(JSON.parse(await readFile(file, "utf8")));
}

function exportAll(file: string): ReturnType<typeof drudgery> {
  return drudgery("analytics", "export", "--all", "--output", file);
}

describe("drudgery analytics export", () => {
  test("saves only the person's own records", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    await saveAction(ada.id, "2026-06-09T12:00:00Z");
    await saveAction(ben.id, "2026-06-09T12:00:00Z");
    await signInToCli(site.origin(), ada);
    const folder = scratchDirectory("cli-export");
    const file = join(folder, "mine.json");

    await expect(
      drudgery("analytics", "export", "--output", file),
    ).resolves.toStrictEqual({
      status: 0,
      stdout: `Saved to ${file}\n`,
      stderr: "",
    });
    const saved = await savedExport(file);
    expect(saved.accountId).toBe(ada.id);
    expect(JSON.stringify(saved)).not.toContain(ben.id);
    // biome-ignore lint/suspicious/noBitwiseOperators: file modes are bits
    expect((await stat(file)).mode & ANY_ACCESS).toBe(0);
    await expect(readdir(folder)).resolves.toStrictEqual(["mine.json"]);
  });

  test("saves everyone's records only for an admin", async () => {
    const [ada, ben] = [await testUser(), await testUser()];
    await saveAction(ben.id, "2026-06-09T12:00:00Z");
    const folder = scratchDirectory("cli-export-all");
    const file = join(folder, "all.json");

    await signInToCli(site.origin(), ada);
    await expect(exportAll(file)).resolves.toStrictEqual({
      status: 1,
      stdout: "",
      stderr: "Only admins can do this.\n",
    });
    await expect(readdir(folder)).resolves.toStrictEqual([]);

    await makeAdmin(ada.id);
    await signInToCli(site.origin(), ada);
    await expect(exportAll(file)).resolves.toMatchObject({ status: 0 });
    expect(JSON.stringify(await savedExport(file))).toContain(ben.id);
  });

  test("keeps a file that is already there", async () => {
    const file = join(scratchDirectory("cli-export-taken"), "mine.json");
    await writeFile(file, "My notes");

    await expect(
      drudgery("analytics", "export", "--output", file),
    ).resolves.toStrictEqual({
      status: 1,
      stdout: "",
      stderr: `There is already a file at ${file}. To use another name, add --output FILE.\n`,
    });
    await expect(readFile(file, "utf8")).resolves.toBe("My notes");
  });

  test("saves nothing when the download stops early", async () => {
    await signInToCli(site.origin(), await testUser());
    const folder = scratchDirectory("cli-export-cut");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response('{"actions":['),
    );

    await expect(
      drudgery("analytics", "export", "--output", join(folder, "mine.json")),
    ).resolves.toMatchObject({
      status: 1,
      stderr:
        "The download stopped before the end, so nothing was saved. Try again.\n",
    });
    await expect(readdir(folder)).resolves.toStrictEqual([]);
  });

  test("says when the file can't be saved", async () => {
    await signInToCli(site.origin(), await testUser());
    const file = join(scratchDirectory("cli-export-lost"), "none", "mine.json");
    const { status, stderr } = await drudgery(
      "analytics",
      "export",
      "--output",
      file,
    );

    expect(status).toBe(1);
    expect(stderr).toContain("The file can't be saved. ENOENT");
  });
});

describe("drudgery analytics usage", () => {
  test("splits the numbers by week", async () => {
    const admin = await adminSignedIn();
    const ben = await testUser();
    await saveView(admin.id, "2026-06-01T12:00:00Z");
    await saveView(ben.id, "2026-06-07T12:00:00Z");
    await saveView(ben.id, "2026-06-08T12:00:00Z", { route: "/timer" });

    const { stdout } = await drudgery(
      "analytics",
      "usage",
      "--since",
      "2026-06-03",
      "--period",
      "week",
    );
    expect(
      stdout,
    ).toBe(`Since 2026-06-01 (UTC), with admins, without test accounts

Active accounts
Starts on   Accounts
2026-06-08         2
2026-06-01         2

Actions
Starts on   Action       Saved  Refused  Failed  Abandoned  Accounts
2026-06-08  cli.approve      1        0       0          0         1

Pages
Starts on   Page    Views  Accounts
2026-06-08  /timer      1         1
2026-06-01  /           2         2

Fights
None.
`);
  });

  test("leaves admins out when asked", async () => {
    const admin = await adminSignedIn();
    await saveView(admin.id, "2026-06-09T12:00:00Z", { route: "/timer" });
    const ben = await testUser();
    await saveView(ben.id, "2026-06-09T12:00:00Z", { route: "/essays" });

    const { stdout } = await drudgery("analytics", "usage", "--exclude-admins");
    expect(stdout).toContain("without admins, without test accounts");
    expect(stdout).toContain("/essays");
    expect(stdout).not.toContain("/timer");
  });

  test("refuses a start that it can't use", async () => {
    await adminSignedIn();
    const refused = {
      status: 1,
      stderr:
        "--since takes a date such as 2026-06-01, or a number of days such as 30d. It can go back 90 days.\n",
    };

    await expect(
      drudgery("analytics", "usage", "--since", "91d"),
    ).resolves.toMatchObject(refused);
    await expect(
      drudgery("analytics", "usage", "--since", "2026-06-31"),
    ).resolves.toMatchObject(refused);
    await expect(
      drudgery("analytics", "usage", "--since", "2026-06-11"),
    ).resolves.toMatchObject(refused);
    await expect(
      drudgery("analytics", "usage", "--since", "90d"),
    ).resolves.toMatchObject({ status: 0 });
  });
});

describe("drudgery analytics health", () => {
  test("lists errors, and shows one by its ID", async () => {
    const admin = await adminSignedIn();
    const id = await saveGroup("RangeError", "2026-06-09T12:00:00Z");
    await saveError(id, admin.id, "2026-06-09T12:00:00Z", 3);

    const list = await drudgery("analytics", "health", "--json");
    expect(JSON.parse(list.stdout)).toMatchObject({
      since: "2026-06-03",
      signedInErrors: [{ id, name: "RangeError", count: 3, accounts: 1 }],
      signedOutErrors: [],
    });

    const { stdout } = await drudgery("analytics", "error", id);
    expect(stdout).toContain("Error: RangeError\nMessage: It broke\n");
    expect(stdout).toContain(`Account: ${admin.id}\n`);
  });

  test("says when there is no error with an ID", async () => {
    await adminSignedIn();
    const missing = {
      status: 1,
      stderr:
        "There is no error with this ID. To list the IDs, run: drudgery analytics health\n",
    };

    await expect(
      drudgery("analytics", "error", crypto.randomUUID()),
    ).resolves.toStrictEqual({ stdout: "", ...missing });
    await expect(
      drudgery("analytics", "error", "../usage"),
    ).resolves.toMatchObject(missing);
  });
});
