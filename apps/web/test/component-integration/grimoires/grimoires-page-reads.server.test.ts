// What the Grimoires page shows with and without a search, and to someone who
// has only an invitation.
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, test, vi } from "vitest";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { pinGrimoire } from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { readGrimoiresPage } from "@/server/features/grimoires/grimoires-page-reads.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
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
  const grimoire = await testData(owner).grimoire(name);
  await testData(owner).task(grimoire, "Water the fern", "daily");
  await savePassage(owner.id, grimoire.id, {
    name: "Fern counts",
    type: "tally",
  });
  await testEssay(owner.id, grimoire.id, "Fern essay");
  await pinGrimoire(owner.id, grimoire.id, true);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the Grimoires page", () => {
  // An hour apart: 23:30 and 00:30 in New York, and one date in UTC.
  test.each([
    { timeZone: "America/New_York", activity: "yesterday" },
    { timeZone: "UTC", activity: GRIMOIRES_PAGE_COPY.today },
  ])(
    "says $activity for the user's own date in $timeZone",
    async ({ timeZone, activity }) => {
      const user = await testUser();
      const { id } = await testData(user).grimoire("Fox den");
      await getDb()
        .update(users)
        .set({ timeZone })
        .where(eq(users.id, user.id));
      await getDb()
        .update(grimoires)
        .set({ createdAt: new Date("2026-06-10T03:30:00Z") })
        .where(eq(grimoires.id, id));
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-06-10T04:30:00Z"));

      const { browsing } = await readGrimoiresPage(user.id, "");

      expect(browsing?.entries).toMatchObject([{ activity }]);
    },
  );

  test.each(SEARCHES)(
    'shows the pinned grimoires, or what "$query" finds in them, with an invitation',
    async ({ query, shown }) => {
      const user = await testUser();
      const inviter = await testUser();
      const den = await testData(inviter).grimoire("Fox den");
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
      expect(pending).toMatchObject([{ grimoireId: den.id }]);
    },
  );

  test.each(SEARCHES)(
    'shows an invitation for the search "$query" to someone with no grimoires',
    async ({ query }) => {
      const [inviter, invited] = [await testUser(), await testUser()];
      const den = await testData(inviter).grimoire("Fern den");
      await addInvitee(inviter, den.id, invited);

      const page = await readGrimoiresPage(invited.id, query);

      expect(page.pending).toMatchObject([{ grimoireId: den.id }]);
      expect(page.browsing?.entries ?? page.found?.grimoires).toStrictEqual([]);
    },
  );
});
