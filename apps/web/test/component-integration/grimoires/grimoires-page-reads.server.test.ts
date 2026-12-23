// What the Grimoires page shows with and without a search, and to someone who
// has only an invitation.
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import { pinGrimoire } from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { readGrimoiresPage } from "@/server/features/grimoires/grimoires-page-reads.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { addInvitee } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { testEssay } from "../essays/essay-test-kit.ts";

// Each search, with how many folios or found passages four of the grimoires
// below give.
const SEARCHES = [
  { query: "", shown: 4 },
  { query: "fern", shown: 12 },
] as const;

// A pinned grimoire with a task, a tally passage and an essay, all found by
// "fern".
async function pinnedGrimoire(owner: User, name: string): Promise<void> {
  const quest = await testData(owner).quest(name);
  await testData(owner).task(quest, "Water the fern", "daily");
  await savePassage(owner.id, quest.id, { name: "Fern counts", type: "tally" });
  await testEssay(owner.id, quest.id, "Fern essay");
  await pinGrimoire(owner.id, quest.id, true);
}

describe("use_case_view_grimoires", () => {
  test.each(SEARCHES)(
    'shows the pinned grimoires, or what "$query" finds in them, with an invitation',
    async ({ query, shown }) => {
      const user = await testUser();
      const inviter = await testUser();
      const den = await testData(inviter).quest("Fox den");
      await addInvitee(inviter, den.id, user);
      await Promise.all(
        ["First", "Second", "Third", "Fourth"].map((name) =>
          pinnedGrimoire(user, name),
        ),
      );

      const { browsing, found, pending } = await readGrimoiresPage(
        user.id,
        query,
      );

      expect(browsing?.folios.length ?? found?.passages.length).toBe(shown);
      expect(pending).toMatchObject([{ questId: den.id }]);
    },
  );

  test.each(SEARCHES)(
    'shows an invitation for the search "$query" to someone with no grimoires',
    async ({ query }) => {
      const [inviter, invited] = [await testUser(), await testUser()];
      const den = await testData(inviter).quest("Fern den");
      await addInvitee(inviter, den.id, invited);

      const page = await readGrimoiresPage(invited.id, query);

      expect(page.pending).toMatchObject([{ questId: den.id }]);
      expect(page.browsing?.entries ?? page.found?.grimoires).toStrictEqual([]);
    },
  );
});
