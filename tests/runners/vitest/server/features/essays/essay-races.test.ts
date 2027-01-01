import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import {
  lockEssay,
  sharedEssay,
  writeInTurn,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  writeOnceRemoved,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { readEssayOutline } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import { changeOutline, removeEssay } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";

const FIRST_WORDS = 30;
const LATER_WORDS = 80;

function prose(word: string, count: number): string {
  return `${word} `.repeat(count).trim();
}

describe("two saves of one essay", () => {
  test("keep both new paragraphs in order and earn each hundred words once", async () => {
    const at = new Date();
    const { owner, member, address, first } = await sharedEssay(prose("river", FIRST_WORDS), at);
    const texts = [prose("flood", LATER_WORDS), prose("delta", LATER_WORDS)];

    await expect(
      writeInTurn(
        address,
        () =>
          saveParagraph(owner.id, address, { place: { kind: "end" }, text: texts[0] ?? "" }, at),
        () =>
          saveParagraph(member.id, address, { place: { kind: "end" }, text: texts[1] ?? "" }, at),
      ),
    ).resolves.toMatchObject([{ kind: "saved" }, { kind: "saved" }]);

    await expect(
      getDb()
        .select({
          content: outlineNodes.content,
          position: outlineNodes.position,
        })
        .from(outlineNodes)
        .where(eq(outlineNodes.essayId, address.essayId))
        .orderBy(outlineNodes.position),
    ).resolves.toStrictEqual(
      [first.text, ...texts].map((content, position) => ({
        content,
        position,
      })),
    );
    expect((await readExperience(owner.id)).counts.writing).toBe(1);
    expect((await readExperience(member.id)).counts.writing).toBe(0);
  });

  test("keep the first text of a paragraph that both change, and show the second a conflict", async () => {
    const { owner, member, address, first } = await sharedEssay(prose("river", FIRST_WORDS));
    const { id, version } = first;

    await expect(
      writeInTurn(
        address,
        () => saveParagraph(owner.id, address, { id, version, text: "Mine." }),
        () => saveParagraph(member.id, address, { id, version, text: "Theirs." }),
      ),
    ).resolves.toMatchObject([{ kind: "saved" }, { kind: "conflict" }]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id, content: "Mine." }],
    });
  });
});

describe("a write that waits while its writer leaves the goal", () => {
  test.for([
    {
      change: "a paragraph",
      write: (user: User, address: EssayAddress) =>
        saveParagraph(user.id, address, {
          place: { kind: "end" },
          text: "Too late.",
        }),
    },
    {
      change: "an outline change",
      write: (user: User, address: EssayAddress) =>
        changeOutline(user.id, address, {
          place: { kind: "end" },
          kind: "add",
          node: { kind: "section", name: "Too late" },
        }),
    },
  ])("saves nothing of $change", async ({ write }) => {
    const { owner, member, address, first } = await sharedEssay(prose("river", FIRST_WORDS));

    await expect(
      writeOnceRemoved(member.id, address.goalId, () => write(member, address)),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);

    const { nodes } = await readEssayOutline(owner.id, address);

    expect(nodes.map(({ id }) => id)).toStrictEqual([first.id]);
  });
});

describe("an essay's removal that waits while its writer leaves the goal", () => {
  test("keeps the essay", async () => {
    const { owner, member, address, first } = await sharedEssay(prose("river", FIRST_WORDS));

    await expect(
      writeOnceRemoved(member.id, address.goalId, () => removeEssay(member.id, address)),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id: first.id }],
    });
  });
});

describe("an essay's removal that fails", () => {
  test("answers with what couldn't be saved and keeps the essay", async () => {
    spyOnErrorLog();
    const { owner, address, first } = await sharedEssay(prose("river", FIRST_WORDS));
    await signIn(owner);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockEssay(tx, address);
          await startWrites();
          await tx.execute(sql`
            select pg_cancel_backend(pid) from pg_stat_activity
            where pg_backend_pid() = any(pg_blocking_pids(pid))
          `);
        },
        () => removeEssayAction(address),
      ),
    ).resolves.toStrictEqual([
      {
        status: "fulfilled",
        value: { kind: "problem", text: t("passages.removeFailed") },
      },
    ]);
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id: first.id }],
    });
  });
});
