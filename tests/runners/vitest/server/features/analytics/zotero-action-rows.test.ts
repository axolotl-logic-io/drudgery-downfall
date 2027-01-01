import { describe, expect, test, vi } from "vitest";
import {
  answerWithTooManyItems,
  heldSync,
  referenceBy,
} from "#tests/runners/vitest/server/features/zotero/zotero-sync-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  connectZotero,
  type ZoteroGoal,
  zoteroGoal,
  zoteroUsername,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import {
  changeZoteroReferenceAction,
  removeZoteroPassageAction,
  syncZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import { ZOTERO_REFERENCE_ID, type ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import {
  actionRows,
  type Expected,
  failed,
  failNextWrite,
  MARK,
  refused,
  rowOf,
  saved,
  settled,
  signedOutCount,
} from "./action-rows-test-kit.ts";

interface List extends ZoteroGoal {
  readonly austen: ZoteroReferenceId;
  readonly zola: ZoteroReferenceId;
}

async function list(isCheckable = true): Promise<List> {
  const goal = await zoteroGoal(await testUser(), {
    items: [
      { bib: bookBib("Austen, Jane", `${MARK} One`) },
      { bib: bookBib("Zola, Émile", `${MARK} Two`) },
    ],
    checkable: isCheckable,
    collection: MARK,
  });
  const { id: austen } = await referenceBy(goal, "Austen");
  const { id: zola } = await referenceBy(goal, "Zola");
  await signIn(goal.owner);
  return { ...goal, austen, zola };
}

type Change = Parameters<typeof changeZoteroReferenceAction>[0]["change"];

const CHANGES: readonly (readonly [
  label: string,
  expected: Expected,
  change: (list: List) => Change,
])[] = [
  [
    "checkmark",
    saved("zotero.mark-reference"),
    ({ austen }): Change => ({ kind: "mark", id: austen, checked: true }),
  ],
  [
    "bury",
    saved("zotero.bury-reference"),
    ({ austen }): Change => ({ kind: "bury", id: austen, buried: true }),
  ],
  [
    "move",
    saved("zotero.move-reference"),
    ({ austen, zola }): Change => ({ kind: "move", id: zola, before: austen }),
  ],
  [
    "change of a reference that is gone",
    refused("zotero.bury-reference", "missing"),
    (): Change => ({
      kind: "bury",
      id: ZOTERO_REFERENCE_ID.parse(crypto.randomUUID()),
      buried: true,
    }),
  ],
];

describe(changeZoteroReferenceAction, () => {
  test.for(CHANGES)("records the %s", async ([, expected, change]) => {
    const here = await list();
    const { owner, goalId, passageId } = here;

    await expect(
      rowOf(owner.id, () =>
        changeZoteroReferenceAction({ goalId, passageId, change: change(here) }),
      ),
    ).resolves.toMatchObject({ ...expected, goalId, passageId });
  });

  test("records a checkmark on a list without them", async () => {
    const { owner, goalId, passageId, austen } = await list(false);

    await expect(
      rowOf(owner.id, () =>
        changeZoteroReferenceAction({
          goalId,
          passageId,
          change: {
            kind: "mark",
            id: austen,
            checked: true,
          },
        }),
      ),
    ).resolves.toMatchObject(refused("zotero.mark-reference", "closed"));
  });
});

describe(syncZoteroPassageAction, () => {
  test.for([
    [saved("zotero.sync"), (): void => undefined],
    [
      refused("zotero.sync", "zotero-unavailable"),
      ({ username }: List): Promise<unknown> =>
        steerZotero(username, { kind: "fail", isFailing: true }),
    ],
    [
      refused("zotero.sync", "zotero-busy"),
      (): void => {
        vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
          new Response("", { status: HTTP_STATUS.tooManyRequests }),
        );
      },
    ],
    [refused("zotero.sync", "collection-too-large"), answerWithTooManyItems],
    [
      refused("zotero.sync", "collection-missing"),
      ({ username, collectionKey }: List): Promise<unknown> =>
        steerZotero(username, { kind: "delete-collection", collectionKey }),
    ],
    [
      refused("zotero.sync", "access-ended"),
      ({ username }: List): Promise<unknown> => steerZotero(username, { kind: "revoke-keys" }),
    ],
    [
      refused("zotero.sync", "other-account"),
      ({ owner }: List): Promise<unknown> => connectZotero(owner, zoteroUsername()),
    ],
  ] as const)("records $0.outcome $0.reason", async ([expected, prepare]) => {
    const here = await list();
    const { owner, goalId, passageId } = here;
    spyOnErrorLog();
    await prepare(here);

    await expect(
      rowOf(owner.id, () => syncZoteroPassageAction({ goalId, passageId })),
    ).resolves.toMatchObject({ ...expected, goalId, passageId });
  });

  test("records a sync that waits for another", async () => {
    const here = await list();
    const { owner, goalId, passageId } = here;
    const { running, release } = await heldSync(here);
    await syncZoteroPassageAction({ goalId, passageId });
    await release();
    await running;

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      refused("zotero.sync", "already-syncing"),
    ]);
  });
});

describe("a Zotero list's buttons", () => {
  test("removing records the goal that is left", async () => {
    const { owner, goalId, passageId } = await list();
    await settled(() => removeZoteroPassageAction({ goalId, passageId }));
    await removeZoteroPassageAction({ goalId, passageId });

    const left = { goalId, passageId: null };

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...saved("zotero.remove-list"), ...left },
      { ...refused("zotero.remove-list", "missing"), ...left },
    ]);
  });

  test.for([
    ["zotero.sync", syncZoteroPassageAction],
    ["zotero.remove-list", removeZoteroPassageAction],
    [
      "zotero.mark-reference",
      (place: { goalId: GoalId; passageId: PassageId }): Promise<unknown> =>
        changeZoteroReferenceAction({
          ...place,
          change: {
            kind: "mark",
            id: ZOTERO_REFERENCE_ID.parse(crypto.randomUUID()),
            checked: true,
          },
        }),
    ],
  ] as const)(
    "%s records an ID that isn't one and a failure, and no row for someone who is signed out",
    async ([action, act]) => {
      const { owner, goalId, passageId } = await list();
      await act(sentRequest({ goalId, passageId: MARK }));
      await failNextWrite();
      await act({ goalId, passageId });
      const before = await signedOutCount(action);
      forgetSessionCookie();
      await settled(() => act({ goalId, passageId }));

      await expect(actionRows(owner.id)).resolves.toMatchObject([
        { ...refused(action, "invalid-input"), goalId, passageId: null },
        { ...failed(action), goalId, passageId },
      ]);
      await expect(signedOutCount(action)).resolves.toBeGreaterThan(before);
    },
  );
});
