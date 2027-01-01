import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import {
  gluttonMorning,
  healthFrom,
  markFloss,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { checkOffAt } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GLUTTON, GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Event } from "@/domain/features/experience/experience.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import { checkOffDamage } from "@/rules/features/fights/monsters.ts";
import { readSkirmishFor } from "@/server/features/skirmishes/skirmish-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { MS_PER_HOUR } from "@/shared/constants/time.ts";
import type { SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { addDays } from "@/shared/local-date.ts";

const ADDED = EVENT_KIND_WEIGHTS.adding;
const WROTE = EVENT_KIND_WEIGHTS.writing;
const CHECKED_OFF = EVENT_KIND_WEIGHTS["checking-off"];

const NOW_MS = Date.now();

function hoursAgo(hours: number): Date {
  return new Date(NOW_MS - hours * MS_PER_HOUR);
}

interface Work {
  readonly event: Event;
  readonly at: Date;
  readonly gold?: number;
}

/** Stores work that hit no monster. */
async function workedAt(user: User, ...work: readonly Work[]): Promise<void> {
  await getDb()
    .insert(events)
    .values(
      work.map(({ event, at, gold }) => ({
        userId: user.id,
        event,
        source: crypto.randomUUID(),
        gold,
        gainedAt: at,
        recordedAt: at,
      })),
    );
}

/** Stores a guest's stays in a fight. */
async function stayedIn(
  skirmishId: SkirmishId,
  guest: User,
  ...stays: readonly { readonly joinedAt: Date; readonly leftAt: Date | null }[]
): Promise<void> {
  await getDb()
    .insert(skirmishFighters)
    .values(stays.map((stay) => ({ skirmishId, userId: guest.id, ...stay })));
}

async function viewerIn(fight: SkirmishId, user: User): Promise<SkirmishViewer> {
  const [stored] = await getDb()
    .select({ code: skirmishes.code })
    .from(skirmishes)
    .where(eq(skirmishes.id, fight));
  const skirmish = stored && (await readSkirmishFor(user.id, stored.code));
  requireTestCondition(skirmish !== undefined, "The fight was not found");
  return skirmish.viewer;
}

test("a win gives the prize and everything that the work in the fight earned", async () => {
  const user = await testUser();
  await healthFrom(user, hoursAgo(9));
  const fight = await seedFight(user, GNOME.id, hoursAgo(5), { slainAt: hoursAgo(2) });
  await workedAt(
    user,
    { event: "adding", at: hoursAgo(6) },
    { event: "checking-off", at: hoursAgo(6), gold: 15 },
    { event: "adding", at: hoursAgo(4) },
    { event: "writing", at: hoursAgo(4) },
    { event: "checking-off", at: hoursAgo(3), gold: 7 },
    { event: "writing", at: hoursAgo(1) },
    { event: "checking-off", at: hoursAgo(1), gold: 11 },
  );

  const { damage, gains } = await viewerIn(fight, user);

  expect(damage).toBe(GNOME.hitPoints * checkOffDamage(GNOME, "daily"));
  expect(gains).toStrictEqual({
    skirmishId: fight,
    prize: GNOME.prize,
    total: {
      experience:
        ADDED + WROTE + CHECKED_OFF + GNOME.hitPoints * CHECKED_OFF + GNOME.prize.experience,
      gold: 7 + GNOME.prize.gold,
    },
  });
});

test("work counts only while the fighter is in a fight, which may give no prize", async () => {
  const host = await testUser();
  const guest = await testUser();
  await healthFrom(guest, hoursAgo(9));
  const fight = await seedFight(host, GNOME.id, hoursAgo(8), { fledAt: hoursAgo(2) });
  await stayedIn(
    fight,
    guest,
    { joinedAt: hoursAgo(7), leftAt: hoursAgo(5) },
    { joinedAt: hoursAgo(4), leftAt: null },
  );
  await workedAt(
    guest,
    { event: "checking-off", at: hoursAgo(6), gold: 5 },
    { event: "checking-off", at: hoursAgo(4.5), gold: 15 },
    { event: "writing", at: hoursAgo(3) },
    { event: "writing", at: hoursAgo(1) },
  );

  const { gains } = await viewerIn(fight, guest);

  expect(gains).toStrictEqual({
    skirmishId: fight,
    prize: undefined,
    total: { experience: CHECKED_OFF + WROTE, gold: 5 },
  });
});

test("someone who left before the win gets no prize, and a stranger has no gains", async () => {
  const host = await testUser();
  const guest = await testUser();
  await healthFrom(guest, hoursAgo(9));
  const fight = await seedFight(host, GNOME.id, hoursAgo(8), { slainAt: hoursAgo(2) });
  await stayedIn(fight, guest, { joinedAt: hoursAgo(7), leftAt: hoursAgo(5) });
  await workedAt(guest, { event: "adding", at: hoursAgo(6) }, { event: "adding", at: hoursAgo(4) });

  expect((await viewerIn(fight, guest)).gains).toStrictEqual({
    skirmishId: fight,
    prize: undefined,
    total: { experience: ADDED, gold: 0 },
  });
  expect((await viewerIn(fight, await testUser())).gains).toBeUndefined();
});

test("a check-off that is taken back after the win leaves the prize", async () => {
  const setup = await gluttonMorning();
  const { owner, goal, floss } = setup;
  const days = Math.ceil(GLUTTON.hitPoints / checkOffDamage(GLUTTON, "daily"));
  await checkOffAt(
    owner,
    goal,
    { id: floss.id, number: floss.taskNumber ?? 0 },
    ...Array.from({ length: days }, (_, index) => ({
      at: new Date(`${addDays("2026-03-08", index)}T12:00:00Z`),
      timeZone: "UTC",
      cadence: "daily" as const,
    })),
  );
  const [fight] = await getDb()
    .select({ id: skirmishes.id })
    .from(skirmishes)
    .where(eq(skirmishes.hostId, owner.id));
  requireTestCondition(fight !== undefined, "The fight was not stored");
  const won = await viewerIn(fight.id, owner);

  await markFloss(setup, "2026-03-08", false);
  const { damage, gains } = await viewerIn(fight.id, owner);

  expect(won.gains?.total).toStrictEqual({
    experience: days * CHECKED_OFF + GLUTTON.prize.experience,
    gold: GLUTTON.prize.gold,
  });
  expect(damage).toBe(won.damage - checkOffDamage(GLUTTON, "daily"));
  expect(gains).toStrictEqual({
    skirmishId: fight.id,
    prize: GLUTTON.prize,
    total: {
      experience: (days - 1) * CHECKED_OFF + GLUTTON.prize.experience,
      gold: GLUTTON.prize.gold,
    },
  });
});
