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
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroUsername,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import {
  changeZoteroReferenceAction,
  removeZoteroPassageAction,
  syncZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import { ZOTERO_REFERENCE_ID, type ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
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

interface List extends ZoteroGrimoire {
  readonly austen: ZoteroReferenceId;
  readonly zola: ZoteroReferenceId;
}

async function list(isCheckable = true): Promise<List> {
  const grimoire = await zoteroGrimoire(await testUser(), {
    items: [
      { bib: bookBib("Austen, Jane", `${MARK} One`) },
      { bib: bookBib("Zola, Émile", `${MARK} Two`) },
    ],
    checkable: isCheckable,
    collection: MARK,
  });
  const { id: austen } = await referenceBy(grimoire, "Austen");
  const { id: zola } = await referenceBy(grimoire, "Zola");
  await signIn(grimoire.owner);
  return { ...grimoire, austen, zola };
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
    const { owner, grimoireId, passageId } = here;

    await expect(
      rowOf(owner.id, () =>
        changeZoteroReferenceAction({ grimoireId, passageId, change: change(here) }),
      ),
    ).resolves.toMatchObject({ ...expected, grimoireId, passageId });
  });

  test("records a checkmark on a list without them", async () => {
    const { owner, grimoireId, passageId, austen } = await list(false);

    await expect(
      rowOf(owner.id, () =>
        changeZoteroReferenceAction({
          grimoireId,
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
    const { owner, grimoireId, passageId } = here;
    spyOnErrorLog();
    await prepare(here);

    await expect(
      rowOf(owner.id, () => syncZoteroPassageAction({ grimoireId, passageId })),
    ).resolves.toMatchObject({ ...expected, grimoireId, passageId });
  });

  test("records a sync that waits for another", async () => {
    const here = await list();
    const { owner, grimoireId, passageId } = here;
    const { running, release } = await heldSync(here);
    await syncZoteroPassageAction({ grimoireId, passageId });
    await release();
    await running;

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      refused("zotero.sync", "already-syncing"),
    ]);
  });
});

describe("a Zotero list's buttons", () => {
  test("removing records the grimoire that is left", async () => {
    const { owner, grimoireId, passageId } = await list();
    await settled(() => removeZoteroPassageAction({ grimoireId, passageId }));
    await removeZoteroPassageAction({ grimoireId, passageId });

    const left = { grimoireId, passageId: null };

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
      (place: { grimoireId: GrimoireId; passageId: PassageId }): Promise<unknown> =>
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
      const { owner, grimoireId, passageId } = await list();
      await act(sentRequest({ grimoireId, passageId: MARK }));
      await failNextWrite();
      await act({ grimoireId, passageId });
      const before = await signedOutCount(action);
      forgetSessionCookie();
      await settled(() => act({ grimoireId, passageId }));

      await expect(actionRows(owner.id)).resolves.toMatchObject([
        { ...refused(action, "invalid-input"), grimoireId, passageId: null },
        { ...failed(action), grimoireId, passageId },
      ]);
      await expect(signedOutCount(action)).resolves.toBeGreaterThan(before);
    },
  );
});
