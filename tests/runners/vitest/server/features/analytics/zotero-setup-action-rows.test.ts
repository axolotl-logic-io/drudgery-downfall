import { describe, expect, test, vi } from "vitest";
import { answerWithTooManyItems } from "#tests/runners/vitest/server/features/zotero/zotero-sync-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { withOtherSessionSecret } from "#tests/runners/vitest/server/shared/session-secret-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { savedPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  type ZoteroGrimoire,
  zoteroGrimoire,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import { HTTP_STATUS } from "@/server/constants/http-status.ts";
import { readZoteroClientIfSet } from "@/server/shared/env.ts";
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

type Fields = Readonly<Record<string, string>>;

async function list(): Promise<ZoteroGrimoire> {
  const grimoire = await zoteroGrimoire(await testUser(), {
    items: [{ bib: bookBib("Austen, Jane", `${MARK} One`) }],
    collection: MARK,
  });
  await savedPassage(grimoire.owner.id, grimoire.grimoireId, {
    type: "task",
    name: `${MARK} taken`,
  });
  await signIn(grimoire.owner);
  spyOnErrorLog();
  return grimoire;
}

const FORMS = {
  "zotero.connect": (form: FormData): Promise<unknown> =>
    connectZoteroAction({}, form),
  "zotero.add-list": (form: FormData): Promise<unknown> =>
    createZoteroPassageAction({}, form),
  "zotero.change-list": saveZoteroPassageSettingsAction,
} as const;

type FormAction = keyof typeof FORMS & ActionName;

function fieldsOf(
  action: FormAction,
  { grimoireId, passageId, collectionKey }: ZoteroGrimoire,
): Fields {
  return {
    "zotero.connect": { grimoireId, section: "zotero" },
    "zotero.add-list": { grimoireId, collectionKey },
    "zotero.change-list": { grimoireId, passageId, name: `${MARK} new` },
  }[action];
}

function answerOnce(answer: Error | Response): void {
  const fetching = vi.spyOn(globalThis, "fetch");
  if (answer instanceof Error) {
    fetching.mockRejectedValueOnce(answer);
  } else {
    fetching.mockResolvedValueOnce(answer);
  }
}

const NO_CHANGE: Fields = {};

const CASES: readonly (readonly [
  action: FormAction,
  expected: Pick<Expected, "outcome" | "reason">,
  change: (list: ZoteroGrimoire) => Fields | Promise<Fields>,
])[] = [
  ["zotero.connect", saved("zotero.connect"), (): Fields => NO_CHANGE],
  [
    "zotero.connect",
    refused("zotero.connect", "zotero-unavailable"),
    (): Fields => {
      answerOnce(new TypeError("fetch failed"));
      return NO_CHANGE;
    },
  ],
  [
    "zotero.connect",
    refused("zotero.connect", "invalid-input"),
    (): Fields => ({ section: MARK }),
  ],
  [
    "zotero.add-list",
    saved("zotero.add-list"),
    async ({ username }): Promise<Fields> => ({
      collectionKey: await steerZotero(username, {
        kind: "add-collection",
        name: `${MARK} later`,
      }),
    }),
  ],
  [
    "zotero.add-list",
    refused("zotero.add-list", "name-taken"),
    (): Fields => NO_CHANGE,
  ],
  [
    "zotero.add-list",
    refused("zotero.add-list", "invalid-input"),
    (): Fields => ({ collectionKey: MARK }),
  ],
  [
    "zotero.add-list",
    refused("zotero.add-list", "zotero-unavailable"),
    async ({ username }): Promise<Fields> => {
      await steerZotero(username, { kind: "fail", isFailing: true });
      return NO_CHANGE;
    },
  ],
  [
    "zotero.add-list",
    refused("zotero.add-list", "zotero-busy"),
    (): Fields => {
      answerOnce(new Response("", { status: HTTP_STATUS.tooManyRequests }));
      return NO_CHANGE;
    },
  ],
  [
    "zotero.add-list",
    refused("zotero.add-list", "collection-too-large"),
    (): Fields => {
      answerWithTooManyItems();
      return NO_CHANGE;
    },
  ],
  [
    "zotero.add-list",
    refused("zotero.add-list", "collection-missing"),
    async ({ username, collectionKey }): Promise<Fields> => {
      await steerZotero(username, { kind: "delete-collection", collectionKey });
      return NO_CHANGE;
    },
  ],
  [
    "zotero.add-list",
    refused("zotero.add-list", "access-ended"),
    async ({ username }): Promise<Fields> => {
      await steerZotero(username, { kind: "revoke-keys" });
      return NO_CHANGE;
    },
  ],
  ["zotero.change-list", saved("zotero.change-list"), (): Fields => NO_CHANGE],
  [
    "zotero.change-list",
    refused("zotero.change-list", "name-taken"),
    (): Fields => ({ name: `${MARK} taken` }),
  ],
  [
    "zotero.change-list",
    refused("zotero.change-list", "needs-name"),
    (): Fields => ({ name: " " }),
  ],
  [
    "zotero.change-list",
    refused("zotero.change-list", "invalid-text"),
    (): Fields => ({ name: `${MARK}\n${MARK}` }),
  ],
  [
    "zotero.change-list",
    refused("zotero.change-list", "invalid-input"),
    (): Fields => ({ checkable: MARK }),
  ],
  [
    "zotero.change-list",
    refused("zotero.change-list", "missing"),
    (): Fields => ({ passageId: crypto.randomUUID() }),
  ],
];

describe("a Zotero form", () => {
  test.for(CASES)(
    "%s records $1.outcome $1.reason",
    async ([action, expected, change]) => {
      const here = await list();
      const { owner, grimoireId } = here;
      const form = formOf({
        ...fieldsOf(action, here),
        ...(await change(here)),
      });
      const row = await rowOf(owner.id, () => FORMS[action](form));

      expect(row).toMatchObject({ ...expected, action, grimoireId });
    },
  );

  test("records that the site has no Zotero client", async () => {
    const here = await list();
    const configured = readZoteroClientIfSet()?.key;
    vi.stubEnv("ZOTERO_CLIENT_KEY", "");
    try {
      await connectZoteroAction({}, formOf(fieldsOf("zotero.connect", here)));
    } finally {
      vi.stubEnv("ZOTERO_CLIENT_KEY", configured);
    }

    await expect(actionRows(here.owner.id)).resolves.toMatchObject([
      refused("zotero.connect", "not-configured"),
    ]);
  });

  test("records which passage an added list became, and which one changed", async () => {
    const here = await list();
    const { owner, grimoireId, passageId, username } = here;
    const collectionKey = await steerZotero(username, {
      kind: "add-collection",
      name: `${MARK} later`,
    });
    await settled(() =>
      createZoteroPassageAction({}, formOf({ grimoireId, collectionKey })),
    );
    await saveZoteroPassageSettingsAction(
      formOf(fieldsOf("zotero.change-list", here)),
    );
    const passages = await readPassages(owner.id, grimoireId);
    const added = passages.find(({ name }) => name === `${MARK} later`);

    expect(added).toBeDefined();
    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...saved("zotero.add-list"), passageId: added?.id },
      { ...saved("zotero.change-list"), passageId },
    ]);
  });

  test.for([
    "zotero.connect",
    "zotero.add-list",
    "zotero.change-list",
  ] as const)(
    "%s records a failure and a stranger's try, and no row for someone who is signed out",
    async (action) => {
      const here = await list();
      const { owner, grimoireId } = here;
      const form = formOf(fieldsOf(action, here));
      await failNextWrite();
      await settled(() => FORMS[action](form));
      const before = await signedOutCount(action);
      forgetSessionCookie();
      await settled(() => FORMS[action](form));
      const signedOut = await signedOutCount(action);
      const stranger = await testUser();
      await signIn(stranger);

      await expect(
        rowOf(stranger.id, () => FORMS[action](form)),
      ).resolves.toMatchObject({
        ...refused(action, "missing"),
        grimoireId: null,
        passageId: null,
      });
      await expect(actionRows(owner.id)).resolves.toMatchObject([
        { ...failed(action), grimoireId },
      ]);
      expect(signedOut).toBeGreaterThan(before);
    },
  );
});

describe(disconnectZoteroAction, () => {
  test("records a disconnect, and a failure", async () => {
    const { owner } = await list();
    await failNextWrite();
    await disconnectZoteroAction();
    await disconnectZoteroAction();

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      failed("zotero.disconnect"),
      { ...saved("zotero.disconnect"), grimoireId: null, passageId: null },
    ]);
  });

  test("records a key that the site can't open", async () => {
    const { owner } = await list();
    await withOtherSessionSecret(async () => {
      await signIn(owner);

      await expect(
        rowOf(owner.id, () => disconnectZoteroAction()),
      ).resolves.toMatchObject(refused("zotero.disconnect", "key-unreadable"));
    });
  });
});
