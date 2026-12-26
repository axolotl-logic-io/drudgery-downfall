import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import {
  requestWithSession,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  answerZoteroAuthorization,
  steerZotero,
} from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  connectZotero,
  zoteroUsername,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import { GET as zoteroCallback } from "@/app/api/zotero/callback/route.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { beginZoteroConnection } from "@/server/features/zotero/zotero-connection.ts";
import {
  failed,
  failNextWrite,
  MARK,
  refused,
  rowOf,
  saved,
  signedOutCount,
} from "./action-rows-test-kit.ts";

const SITE = "http://localhost:3494";
const FINISH = "zotero.finish-connecting";
const UNKNOWN = `${SITE}/api/zotero/callback?oauth_token=${MARK}&oauth_verifier=${MARK}`;

async function answered(
  user: User,
  username: string,
  decision: "accept" | "deny",
): Promise<URL> {
  const started = await beginZoteroConnection(user.id, {
    siteName: MARK,
    origin: SITE,
    grimoireId: sampleGrimoireId(),
    section: "zotero",
  });
  requireTestCondition(started.kind === "authorize", started.kind);
  return await answerZoteroAuthorization(started.url, username, decision);
}

async function returnedTo(url: string): Promise<string | null> {
  const response = await zoteroCallback(requestWithSession(url));
  requireTestCondition(
    response.status === HTTP_STATUS.seeOther,
    `The callback answered ${response.status}`,
  );
  return new URL(response.headers.get("location") ?? "").searchParams.get(
    "zotero",
  );
}

type Prepare = (username: string) => Promise<unknown>;

const RETURNS: readonly (readonly [
  outcome: string,
  decision: "accept" | "deny",
  expected: ReturnType<typeof saved>,
  prepare: Prepare,
])[] = [
  [
    "connected",
    "accept",
    saved(FINISH),
    (): Promise<void> => Promise.resolve(),
  ],
  [
    "failed",
    "deny",
    refused(FINISH, "access-ended"),
    (): Promise<void> => Promise.resolve(),
  ],
  [
    "no-library",
    "accept",
    refused(FINISH, "access-ended"),
    (username): Promise<unknown> =>
      steerZotero(username, {
        kind: "set-access",
        access: { user: { notes: true } },
      }),
  ],
];

describe("the return from Zotero", () => {
  test.for(RETURNS)(
    "records $2.outcome $2.reason when Zotero sends back %s",
    async ([outcome, decision, expected, prepare]) => {
      const user = await testUser();
      const username = zoteroUsername();
      await prepare(username);
      const back = await answered(user, username, decision);
      await signIn(user);

      await expect(
        rowOf(user.id, async () => {
          await expect(returnedTo(back.toString())).resolves.toBe(outcome);
        }),
      ).resolves.toMatchObject({ ...expected, grimoireId: null });
    },
  );

  test("records a new key as saved when Zotero keeps the earlier one", async () => {
    const user = await testUser();
    const username = zoteroUsername();
    await connectZotero(user, username);
    await steerZotero(username, { kind: "keep-keys", isKeeping: true });
    const back = await answered(user, username, "accept");
    await signIn(user);
    spyOnErrorLog();

    await expect(
      rowOf(user.id, async () => {
        await expect(returnedTo(back.toString())).resolves.toBe(
          "earlier-key-kept",
        );
      }),
    ).resolves.toMatchObject(saved(FINISH));
  });

  test("records a Zotero that doesn't answer", async () => {
    const user = await testUser();
    const username = zoteroUsername();
    const back = await answered(user, username, "accept");
    await steerZotero(username, { kind: "fail", isFailing: true });
    back.searchParams.set("oauth_verifier", MARK);
    await signIn(user);

    await expect(
      rowOf(user.id, () => returnedTo(back.toString())),
    ).resolves.toMatchObject(refused(FINISH, "zotero-unavailable"));
  });

  test("records a return that the site didn't start, and a failure", async () => {
    const [user, other] = [await testUser(), await testUser()];
    await signIn(user);

    await expect(
      rowOf(user.id, () => returnedTo(UNKNOWN)),
    ).resolves.toMatchObject(refused(FINISH, "expired-link"));

    await signIn(other);
    await failNextWrite();

    await expect(
      rowOf(other.id, async () => {
        await expect(returnedTo(UNKNOWN)).resolves.toBe("site-fault");
      }),
    ).resolves.toMatchObject(failed(FINISH));
  });

  test("only adds to the total for someone who is signed out", async () => {
    const before = await signedOutCount(FINISH);

    await expect(returnedTo(UNKNOWN)).resolves.toBe("signed-out");
    await expect(signedOutCount(FINISH)).resolves.toBeGreaterThan(before);
  });
});
