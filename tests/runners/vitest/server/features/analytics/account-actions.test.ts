import { describe, expect, test } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import {
  expectRedirect,
  redirectOf,
} from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import {
  MARKED,
  savedAction,
  signedOutCount,
  takeSavedActions,
  whileChangesFail,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { failStatements } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  setNameAction,
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import { AppError } from "@/util/shared/app-error.ts";

const IDLE = { kind: "idle" } as const;
const LONG = 500;
// A transaction that can't begin would keep its connection.
const ANY = /^(?!begin|commit|rollback)/iu;

const REFUSED_NAMES: readonly {
  readonly name: string;
  readonly reason: ActionReason;
}[] = [
  { name: " ", reason: "needs-name" },
  { name: `${MARKED}\nPines`, reason: "invalid-text" },
  { name: MARKED.repeat(LONG), reason: "too-large" },
];

describe("account settings", () => {
  test("save their action for the account that changed them", async () => {
    const user = await testUser();
    await signIn(user);
    await setNameAction(IDLE, formOf({ name: MARKED }));

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("account.change-name", "saved"),
    ]);

    await setTimeZoneAction(IDLE, formOf({ timeZone: "Asia/Tokyo" }));

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("account.change-time-zone", "saved"),
    ]);
  });

  test.for(REFUSED_NAMES)(
    "a refused name saves $reason",
    async ({ name, reason }) => {
      const user = await testUser();
      await signIn(user);

      await expect(
        setNameAction(IDLE, formOf({ name })),
      ).resolves.toMatchObject({ kind: "invalid" });
      await expect(takeSavedActions(user)).resolves.toStrictEqual([
        savedAction("account.change-name", "refused", reason),
      ]);
    },
  );

  test("an unknown time zone saves a refusal", async () => {
    const user = await testUser();
    await signIn(user);
    await setTimeZoneAction(IDLE, formOf({ timeZone: MARKED }));

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("account.change-time-zone", "refused", "invalid-input"),
    ]);
  });

  test("a failed change saves a failure", async () => {
    const user = await testUser();
    await signIn(user);
    spyOnErrorLog();
    await whileChangesFail(async () => {
      await setNameAction(IDLE, formOf({ name: MARKED }));
    });

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("account.change-name", "failed", "database-unreachable"),
    ]);

    await whileChangesFail(async () => {
      await setTimeZoneAction(IDLE, formOf({ timeZone: "Asia/Tokyo" }));
    });

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("account.change-time-zone", "failed", "database-unreachable"),
    ]);
  });

  test("signed-out use only adds to a count", async () => {
    const before = await signedOutCount("account.change-name", "refused");
    await redirectOf(() => setNameAction(IDLE, formOf({ name: MARKED })));

    await expect(
      signedOutCount("account.change-name", "refused"),
    ).resolves.toBeGreaterThan(before);
  });
});

describe("signing out", () => {
  test.for([
    { action: "account.sign-out", run: signOutAction },
    { action: "account.sign-out-everywhere", run: signOutEverywhereAction },
  ] as const)(
    "$action names the account whose session ended",
    async ({ action, run }) => {
      const user = await testUser();
      await signIn(user);
      await expectRedirect(run, SIGN_IN_PATH);

      await expect(takeSavedActions(user)).resolves.toStrictEqual([
        savedAction(action, "saved"),
      ]);
    },
  );

  test("a failure to end every session saves a failure", async () => {
    const user = await testUser();
    await signIn(user);
    spyOnErrorLog();
    await whileChangesFail(() =>
      expect(signOutEverywhereAction()).rejects.toThrow(AppError),
    );

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction(
        "account.sign-out-everywhere",
        "failed",
        "database-unreachable",
      ),
    ]);
  });

  test("an unreadable session answers with a message, and signing out still works", async () => {
    await signIn(await testUser());
    spyOnErrorLog();
    const failing = failStatements(ANY);
    try {
      await expect(signOutEverywhereAction()).resolves.toBe(
        t("problems.cases.database-unreachable"),
      );
      await expectRedirect(signOutAction, SIGN_IN_PATH);
      await afterTasksDone();
    } finally {
      failing.mockRestore();
    }
  });
});
