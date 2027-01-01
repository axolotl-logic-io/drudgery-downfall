import { describe, expect, test } from "vitest";
import {
  lockEssay,
  sharedEssay,
  writeInTurn,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import {
  writeOnceRemoved,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";
import { citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { storedCitation } from "./citation-test-kit.ts";

async function citedEssay(): Promise<
  Awaited<ReturnType<typeof sharedEssay>> & { readonly citation: string }
> {
  const essay = await sharedEssay("Roads flooded.");
  return { ...essay, citation: await storedCitation(essay.first.id) };
}

describe("a citation that changes while a save waits", () => {
  test("is copied, and shown in a conflict, as the earlier save left it", async () => {
    const { owner, member, address, first, citation } = await citedEssay();
    const { id, version } = first;
    const text = `Roads flooded again. ${citationMarker(citation)}`;

    const [saved, copied, stale] = await writeInTurn(
      address,
      () =>
        saveParagraph(owner.id, address, {
          id,
          version,
          text,
          citations: [{ id: citation, ownText: "Lee 12" }],
        }),
      () => saveParagraph(member.id, address, { place: { kind: "end" }, text }),
      () => saveParagraph(member.id, address, { id, version, text: "Stale." }),
    );

    expect(copied).toMatchObject({
      kind: "saved",
      current: { citations: [{ text: "Lee 12" }] },
    });
    expect(saved).toMatchObject({ kind: "saved" });
    expect(stale).toStrictEqual({
      kind: "conflict",
      latest: {
        id,
        section: null,
        text,
        version: version + 1,
        citations: [
          {
            id: citation,
            text: "Lee 12",
            ownText: "Lee 12",
            defaultText: "Lee",
            entry: [{ text: "Floods", italic: true }],
          },
        ],
      },
      version: version + 1,
      savedBy: null,
      savedAt: expect.any(Date),
    });
  });
});

describe("a stale save by a member who leaves while it waits", () => {
  test("doesn't show them the latest text", async () => {
    const { owner, member, address, first } = await sharedEssay("It rained.");
    const { id, version } = first;
    await saveParagraph(owner.id, address, { id, version, text: "Private." });

    await expect(
      writeOnceRemoved(member.id, address.goalId, () =>
        saveParagraph(member.id, address, { id, version, text: "Stale." }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
  });

  test("doesn't hold up their removal while it waits for the essay", async () => {
    const { owner, member, address, first } = await sharedEssay("It rained.");
    const { id, version } = first;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockEssay(tx, address);
          await startWrites();
          await expect(
            removeFromGoal(owner.id, {
              goalId: address.goalId,
              person: member.id,
            }),
          ).resolves.toStrictEqual({ kind: "saved", removed: "member" });
        },
        () => saveParagraph(member.id, address, { id, version, text: "Too late." }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
  });
});
