import { describe, expect, test } from "vitest";
import { addSection, sharedEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { readEssayNotes } from "#tests/shared/test-database/page-reads-test-kit.ts";
import {
  changeOutlineAction,
  removeEssayAction,
  saveEssayNoteAction,
  saveParagraphAction,
} from "@/actions/features/essays/essay-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { NoteAnswer } from "@/domain/features/essays/essay-note.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { removeEssay } from "@/server/features/essays/essay-writes.ts";
import {
  type ActionRow,
  actionRows,
  type Expected,
  failed,
  failNextWrite,
  MARK,
  nextMoment,
  refused,
  saved,
  signedOutCount,
} from "./action-rows-test-kit.ts";

interface Essay {
  readonly owner: User;
  readonly address: {
    readonly grimoireId: GrimoireId;
    readonly essayId: PassageId;
  };
  readonly place: Pick<ActionRow, "grimoireId" | "passageId">;
  readonly first: ParagraphView;
  readonly outer: NodeId;
  readonly inner: NodeId;
}

async function essay(): Promise<Essay> {
  const { owner, address, first } = await sharedEssay(`${MARK} rises.`);
  const outer = await addSection(owner.id, address, `${MARK} outer`);
  const inner = await addSection(owner.id, address, `${MARK} inner`);
  await signIn(owner);
  await changeOutlineAction({
    ...address,
    change: { kind: "move", id: inner, to: { parentId: outer } },
  });
  const { grimoireId, essayId } = address;
  return {
    owner,
    address,
    place: { grimoireId, passageId: essayId },
    first,
    outer,
    inner,
  };
}

type Cases = readonly (readonly [
  label: string,
  expected: Expected,
  change: (essay: Essay) => object,
])[];

const OUTLINE = "essay.change-outline";

const OUTLINE_CASES: Cases = [
  [
    "added section",
    saved(OUTLINE),
    (): object => ({
      kind: "add",
      node: { kind: "section", name: `${MARK} new` },
      place: { kind: "end" },
    }),
  ],
  [
    "blank name",
    refused(OUTLINE, "needs-name"),
    ({ outer }): object => ({ kind: "rename", id: outer, name: " " }),
  ],
  [
    "name on two lines",
    refused(OUTLINE, "invalid-text"),
    ({ outer }): object => ({
      kind: "rename",
      id: outer,
      name: `${MARK}\n${MARK}`,
    }),
  ],
  [
    "section that is gone",
    refused(OUTLINE, "missing"),
    (): object => ({ kind: "rename", id: crypto.randomUUID(), name: MARK }),
  ],
  [
    "destination that is gone",
    refused(OUTLINE, "missing"),
    ({ outer }): object => ({
      kind: "move",
      id: outer,
      to: { parentId: crypto.randomUUID() },
    }),
  ],
  [
    "section put inside itself",
    refused(OUTLINE, "invalid-input"),
    ({ outer, inner }): object => ({
      kind: "move",
      id: outer,
      to: { parentId: inner },
    }),
  ],
  ["change of an unknown kind", refused(OUTLINE, "invalid-input"), (): object => ({ kind: MARK })],
];

describe(changeOutlineAction, () => {
  test.for(OUTLINE_CASES)("records the %s", async ([, expected, change]) => {
    const here = await essay();
    const { owner, address, place } = here;
    await changeOutlineAction(sentRequest({ ...address, change: change(here) }));

    expect((await actionRows(owner.id)).at(-1)).toMatchObject({
      ...expected,
      ...place,
      count: 1,
    });
  });
});

const PARAGRAPH = "essay.save-paragraph";

const PARAGRAPH_CASES: Cases = [
  [
    "new paragraph",
    saved(PARAGRAPH),
    (): object => ({ place: { kind: "end" }, text: `${MARK} falls.` }),
  ],
  [
    "older version",
    refused(PARAGRAPH, "outdated"),
    ({ first: { id, version } }): object => ({
      id,
      version: version + 1,
      text: MARK,
    }),
  ],
  [
    "paragraph that is gone",
    refused(PARAGRAPH, "missing"),
    (): object => ({ id: crypto.randomUUID(), version: 1, text: MARK }),
  ],
  [
    "request without a text",
    refused(PARAGRAPH, "invalid-input"),
    (): object => ({ place: { kind: MARK } }),
  ],
];

describe(saveParagraphAction, () => {
  test.for(PARAGRAPH_CASES)("records the %s", async ([, expected, change]) => {
    const here = await essay();
    const { owner, address, place } = here;
    await saveParagraphAction(sentRequest({ ...address, change: change(here) }));

    expect((await actionRows(owner.id)).at(-1)).toMatchObject({
      ...expected,
      ...place,
      count: 1,
    });
  });

  test("counts the day's saves in one row", async () => {
    const { owner, address, place } = await essay();
    const before = (await actionRows(owner.id)).length;
    const change = { place: { kind: "end" }, text: `${MARK} again.` };
    await saveParagraphAction(sentRequest({ ...address, change }));
    await saveParagraphAction(sentRequest({ ...address, change }));
    await saveParagraphAction(sentRequest({ ...address, change }));

    expect((await actionRows(owner.id)).slice(before)).toMatchObject([
      { ...saved(PARAGRAPH), ...place, count: 3 },
    ]);
  });
});

const NOTE = "essay.save-note";

describe(saveEssayNoteAction, () => {
  test("counts what saved in one row, and each kind of refusal in its own", async () => {
    const { owner, address, place } = await essay();
    const before = (await actionRows(owner.id)).length;
    function save(fields: object): Promise<NoteAnswer> {
      return saveEssayNoteAction(sentRequest({ ...address, ...fields }));
    }
    await save({ text: `${MARK} note` });
    const [note] = await readEssayNotes(owner.id, address);
    const id = note?.id;
    await save({ id, opened: `${MARK} note`, text: `${MARK} edited` });
    await save({ id, opened: `${MARK} other`, text: `${MARK} late` });
    const removed = await save({ id, text: "" });
    await save({ id, text: "" });
    await save({ id, opened: `${MARK} edited`, text: MARK });
    await save({ undo: "undo" in removed ? removed.undo : undefined });
    await save({ text: " " });
    await nextMoment();
    await save({ text: 1 });

    expect((await actionRows(owner.id)).slice(before)).toMatchObject([
      { ...saved(NOTE), ...place, count: 4 },
      { ...refused(NOTE, "outdated"), ...place, count: 1 },
      { ...refused(NOTE, "missing"), ...place, count: 2 },
      { ...refused(NOTE, "invalid-text"), ...place, count: 1 },
      { ...refused(NOTE, "invalid-input"), ...place, count: 1 },
    ]);
  });
});

describe(removeEssayAction, () => {
  test("records an address that isn't one, and a failure", async () => {
    const { owner, address, place } = await essay();
    const before = (await actionRows(owner.id)).length;
    await removeEssayAction(sentRequest({ ...address, essayId: MARK }));
    await failNextWrite();
    await removeEssayAction(address);

    expect((await actionRows(owner.id)).slice(before)).toMatchObject([
      {
        ...refused("essay.remove", "invalid-input"),
        grimoireId: address.grimoireId,
        passageId: null,
      },
      { ...failed("essay.remove"), ...place },
    ]);
  });

  test("records a removal, and a second one, with the grimoire that is left", async () => {
    const { owner, address } = await essay();
    const before = (await actionRows(owner.id)).length;

    await expect(removeEssayAction(address)).rejects.toThrow("NEXT_REDIRECT");

    await removeEssayAction(address);

    const left = { grimoireId: address.grimoireId, passageId: null };

    expect((await actionRows(owner.id)).slice(before)).toMatchObject([
      { ...saved("essay.remove"), ...left },
      { ...refused("essay.remove", "missing"), ...left },
    ]);
  });
});

describe("an essay's writes that can't be saved", () => {
  test.for([
    [OUTLINE, changeOutlineAction, { change: { kind: "remove" } }],
    [PARAGRAPH, saveParagraphAction, { change: { place: { kind: "end" } } }],
    [NOTE, saveEssayNoteAction, {}],
  ] as const)(
    "%s records a failure, and saves no row for someone who is signed out",
    async ([action, act, fields]) => {
      const { owner, address, place, first } = await essay();
      const before = (await actionRows(owner.id)).length;
      const text = `${MARK} lost`;
      const change = "change" in fields ? { ...fields.change, id: first.id, text } : undefined;
      const request = { ...address, text, change };
      await failNextWrite(action === NOTE ? "insert" : "transaction");
      await act(sentRequest(request));
      const count = await signedOutCount(action);
      forgetSessionCookie();
      await act(sentRequest(request));

      expect((await actionRows(owner.id)).slice(before)).toMatchObject([
        { ...failed(action), ...place },
      ]);
      await expect(signedOutCount(action)).resolves.toBeGreaterThan(count);
    },
  );

  test("a change to an essay that is gone names only its grimoire", async () => {
    const { owner, address } = await essay();
    await removeEssay(owner.id, address);
    const before = (await actionRows(owner.id)).length;
    await saveEssayNoteAction({ ...address, text: MARK });

    expect((await actionRows(owner.id)).slice(before)).toMatchObject([
      {
        ...refused(NOTE, "missing"),
        grimoireId: address.grimoireId,
        passageId: null,
      },
    ]);
  });
});
