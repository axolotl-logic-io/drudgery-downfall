import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { testClientAddress } from "#tests/runners/vitest/server/shared/client-address-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import {
  MARKED,
  savedAction,
  signedOutCount,
  takeSavedActions,
  whileChangesFail,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { sendFeedbackAction } from "@/actions/features/feedback/feedback-action.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { feedback } from "@/server/shared/db/tables/feedback.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  FEEDBACK_MAX,
  FEEDBACK_PER_HOUR,
} from "@/shared/constants/feedback.ts";

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock(import("next/headers"), async (importOriginal) => {
  const { sessionCookies } = await import(
    "#tests/runners/vitest/server/shared/session-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cookies: sessionCookies,
    headers: (): Promise<Headers> => Promise.resolve(request.headers),
  };
});

const SAVED = { kind: "saved" } as const;
const ALL_SAVED = Array.from({ length: FEEDBACK_PER_HOUR }, () => SAVED);
const FAILED = { kind: "problem", text: t("feedback.failed") } as const;
const LIMITED = { kind: "problem", text: t("feedback.limited") } as const;

function unique(text: string): string {
  return `${text} ${crypto.randomUUID()}`;
}

async function sendersOf(text: string): Promise<(UserId | null)[]> {
  const rows = await getDb()
    .select({ userId: feedback.userId })
    .from(feedback)
    .where(eq(feedback.text, text));
  return rows.map(({ userId }) => userId);
}

async function textsFrom(user: UserId): Promise<string[]> {
  const rows = await getDb()
    .select({ text: feedback.text })
    .from(feedback)
    .where(eq(feedback.userId, user));
  return rows.map(({ text }) => text);
}

async function sendUntilLimit(): Promise<unknown[]> {
  const answers: unknown[] = [];
  for (let sent = 0; sent < FEEDBACK_PER_HOUR; sent += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: the limit counts them in order
    answers.push(await sendFeedbackAction(unique("More")));
  }
  return answers;
}

describe(sendFeedbackAction, () => {
  beforeEach(() => {
    request.headers = new Headers({
      host: "localhost",
      "x-forwarded-for": testClientAddress(),
    });
  });

  test("saves the account of the person who is signed in, and no text in the analytics", async () => {
    const { her } = await twoUsers();

    await expect(
      sendFeedbackAction(`  ${MARKED}\n\nMore maps, please.\n`),
    ).resolves.toStrictEqual(SAVED);

    await expect(textsFrom(her.id)).resolves.toStrictEqual([
      `${MARKED}\n\nMore maps, please.`,
    ]);
    await expect(takeSavedActions(her)).resolves.toStrictEqual([
      savedAction("feedback.send", "saved"),
    ]);
  });

  test("saves feedback without an account when nobody is signed in", async () => {
    const text = unique("Signed out");
    const before = await signedOutCount("feedback.send", "saved");

    await expect(sendFeedbackAction(text)).resolves.toStrictEqual(SAVED);

    await expect(sendersOf(text)).resolves.toStrictEqual([null]);
    await expect(
      signedOutCount("feedback.send", "saved"),
    ).resolves.toBeGreaterThan(before);
  });

  test("ignores an account that the browser names", async () => {
    const { other } = await twoUsers();
    forgetSessionCookie();
    const text = unique("Not from them");

    await expect(
      Reflect.apply(sendFeedbackAction, undefined, [text, other.id]),
    ).resolves.toStrictEqual(SAVED);

    await expect(sendersOf(text)).resolves.toStrictEqual([null]);
  });

  test("refuses text that is empty, too long, or not text", async () => {
    const { her } = await twoUsers();

    for (const sent of ["", " \n\0", "a".repeat(FEEDBACK_MAX + 1), { a: 1 }]) {
      // biome-ignore lint/performance/noAwaitInLoops: one session sends them in order
      await expect(
        Reflect.apply(sendFeedbackAction, undefined, [sent]),
      ).resolves.toStrictEqual(FAILED);
    }

    await expect(textsFrom(her.id)).resolves.toStrictEqual([]);
    await expect(takeSavedActions(her)).resolves.toContainEqual(
      savedAction("feedback.send", "refused", "invalid-text"),
    );
  });

  test("saves the longest text, and leaves out what the database can't hold", async () => {
    const { her } = await twoUsers();
    const longest = "a".repeat(FEEDBACK_MAX);

    await expect(sendFeedbackAction(longest)).resolves.toStrictEqual(SAVED);
    await expect(sendFeedbackAction("Bro\0ken\uD800")).resolves.toStrictEqual(
      SAVED,
    );

    expect(new Set(await textsFrom(her.id))).toStrictEqual(
      new Set([longest, "Broken\uFFFD"]),
    );
  });

  test("limits each account apart from the others", async () => {
    const { her, other } = await twoUsers();
    await expect(sendUntilLimit()).resolves.toStrictEqual(ALL_SAVED);

    await expect(sendFeedbackAction("Once more")).resolves.toStrictEqual(
      LIMITED,
    );
    await expect(takeSavedActions(her)).resolves.toContainEqual(
      savedAction("feedback.send", "refused", "limited"),
    );
    await expect(textsFrom(her.id)).resolves.toHaveLength(FEEDBACK_PER_HOUR);

    await signIn(other);
    await expect(sendFeedbackAction("Mine")).resolves.toStrictEqual(SAVED);
  });

  test("limits signed-out visitors by their network", async () => {
    await expect(sendUntilLimit()).resolves.toStrictEqual(ALL_SAVED);
    await expect(sendFeedbackAction("Once more")).resolves.toStrictEqual(
      LIMITED,
    );

    request.headers.set("x-forwarded-for", testClientAddress());
    await expect(
      sendFeedbackAction(unique("Another network")),
    ).resolves.toStrictEqual(SAVED);
  });

  test("answers with a problem when the feedback can't be saved", async () => {
    const { her } = await twoUsers();
    spyOnErrorLog();

    await whileChangesFail(async () => {
      await expect(sendFeedbackAction("Lost")).resolves.toMatchObject({
        kind: "problem",
      });
    });

    await expect(textsFrom(her.id)).resolves.toStrictEqual([]);
  });

  test("goes away with the account that sent it", async () => {
    const user = await testUser();
    await signIn(user);
    const text = unique("Goodbye");
    await sendFeedbackAction(text);

    await getDb().delete(users).where(eq(users.id, user.id));

    await expect(sendersOf(text)).resolves.toStrictEqual([]);
  });
});
