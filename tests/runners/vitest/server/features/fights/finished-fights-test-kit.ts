import { eq } from "drizzle-orm";
import {
  type MissedMorning,
  missedMorning,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { addedAt, fromPassage } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { MS_PER_HOUR } from "@/shared/constants/time.ts";

const OWNER_FIGHT_DAYS = 5;
const MEMBER_FIGHT_DAYS = 30;

interface FinishedFights extends MissedMorning {
  readonly member: User;
  readonly fight: SkirmishId;
  readonly version: number;
}

interface Outcome extends Pick<Activity, "skirmish" | "health"> {
  readonly feedback: Omit<Activity["feedback"], "goldEarned">;
}

async function outcomeFor({ id }: User): Promise<Outcome> {
  const { skirmish, health, feedback } = await readActivityNow(id);
  // Check-offs find gold at random, so the outcome leaves it out.
  const { goldEarned: _, ...lasting } = feedback;
  return { skirmish, health, feedback: lasting };
}

function bothOutcomes({ owner, member }: FinishedFights): Promise<readonly [Outcome, Outcome]> {
  return Promise.all([outcomeFor(owner), outcomeFor(member)]);
}

function withCheckOffs({ feedback, ...outcome }: Outcome, earned: number): Outcome {
  return {
    ...outcome,
    feedback: {
      ...feedback,
      checkOffs: feedback.checkOffs + earned,
      experience: feedback.experience + earned * EVENT_KIND_WEIGHTS["checking-off"],
    },
  };
}

/** Monsters leave a user who does nothing for days, so this keeps the member's fight going. */
async function stayActive(member: User): Promise<void> {
  const errands = await testData(member).grimoire("Errands");
  const errand = await testData(member).task(errands, "Call the bank");
  await checkOffAt(
    member,
    errands,
    taskIdentity(errand),
    ...Array.from({ length: MEMBER_FIGHT_DAYS }, (_, index) => ({
      at: daysFromNow(index - MEMBER_FIGHT_DAYS),
      timeZone: "UTC",
    })),
  );
}

async function finishedFights(): Promise<FinishedFights> {
  const setup = await missedMorning();
  const { owner, grimoire, stretch, floss } = setup;
  const member = await testUser();
  await addMember(owner, grimoire.id, member);
  const memberSince = daysFromNow(-MEMBER_FIGHT_DAYS);
  await getDb()
    .update(grimoireMembers)
    .set({ joinedAt: memberSince })
    .where(eq(grimoireMembers.userId, member.id));
  await addedAt(grimoire, memberSince);
  await seedFight(member, GLUTTON.id, memberSince);
  await stayActive(member);
  const fight = await seedFight(owner, GLUTTON.id, daysFromNow(-OWNER_FIGHT_DAYS));
  const hitsBeforeTheLast = Math.floor(GLUTTON.hitPoints / 2);
  await checkOffAt(
    owner,
    grimoire,
    taskIdentity(stretch),
    ...Array.from({ length: hitsBeforeTheLast }, (_, index) => ({
      at: new Date(Date.now() - (index + 1) * MS_PER_HOUR),
      timeZone: "UTC",
      cadence: "daily" as const,
    })),
  );
  const checked = await fromPassage(owner, setup, true, floss);
  requireTestCondition(checked.kind === "saved", "Floss was not checked off");
  const finished = { ...setup, member, fight, version: checked.version };
  const [owners, members] = await bothOutcomes(finished);

  requireTestCondition(
    owners.skirmish?.result?.outcome === "slaying" &&
      members.skirmish?.result?.outcome === "defeated",
    "The fights have not ended",
  );

  return finished;
}

function changeTasks(
  { owner, grimoire, passageId }: MissedMorning,
  change: Parameters<typeof writePassageContents>[3],
): ReturnType<typeof writePassageContents> {
  return writePassageContents(owner.id, grimoire.id, passageId, change);
}

export type { FinishedFights };
export { bothOutcomes, changeTasks, finishedFights, outcomeFor, withCheckOffs };
