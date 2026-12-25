// Two finished fights that nothing has saved, and what their users see of them.

import { eq } from "drizzle-orm";
import {
  check,
  type MissedMorning,
  missedMorning,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { MS_PER_HOUR } from "@/constants/shared/time.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import { HEALING } from "@/data/features/health/health.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { FightId } from "@/domain/features/fights/fight.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

const OWNER_FIGHT_DAYS = 5;
const MEMBER_FIGHT_DAYS = 30;

interface FinishedFights extends MissedMorning {
  readonly member: User;
  readonly fight: FightId;
  // The change that checked Floss off, for an Undo.
  readonly version: number;
}

type Outcome = Pick<Activity, "fightResult" | "health" | "feedback">;

async function outcomeFor({ id }: User): Promise<Outcome> {
  const { fightResult, health, feedback } = await readActivityNow(id);
  return { fightResult, health, feedback };
}

function bothOutcomes({
  owner,
  member,
}: FinishedFights): Promise<readonly [Outcome, Outcome]> {
  return Promise.all([outcomeFor(owner), outcomeFor(member)]);
}

// How many more check-offs have healed a user since their fight, and how many
// more they made.
interface CheckOffs {
  readonly healed?: number;
  readonly earned?: number;
}

function withCheckOffs(
  { health, feedback, ...outcome }: Outcome,
  { healed = 0, earned = 0 }: CheckOffs,
): Outcome {
  return {
    ...outcome,
    health: health + healed * HEALING,
    feedback: {
      ...feedback,
      healing: feedback.healing + healed * HEALING,
      checkOffs: feedback.checkOffs + earned,
      experience:
        feedback.experience + earned * EVENT_KIND_WEIGHTS["checking-off"],
    },
  };
}

// The owner's check-off of Floss slew their Glutton just now. Missed tasks
// defeated the member at a midnight weeks ago, and nothing has saved either.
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
  await getDb()
    .update(tasks)
    .set({ createdAt: memberSince, recurringSince: memberSince })
    .where(eq(tasks.grimoireId, grimoire.id));
  await seedFight(member, GLUTTON.id, memberSince);
  const fight = await seedFight(
    owner,
    GLUTTON.id,
    daysFromNow(-OWNER_FIGHT_DAYS),
  );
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
  const checked = await check(setup, floss, true);
  requireTestCondition(checked.kind === "saved", "Floss was not checked off");
  const finished = { ...setup, member, fight, version: checked.version };
  const [owners, members] = await bothOutcomes(finished);

  requireTestCondition(
    owners.fightResult?.outcome === "slaying" &&
      members.fightResult?.outcome === "defeated",
    "The fights have not ended",
  );

  return finished;
}

function changeTasks(
  { owner, grimoire, tasksPassage }: MissedMorning,
  change: Parameters<typeof writePassageContents>[3],
): ReturnType<typeof writePassageContents> {
  return writePassageContents(owner.id, grimoire.id, tasksPassage, change);
}

export type { CheckOffs, FinishedFights };
export { bothOutcomes, changeTasks, finishedFights, outcomeFor, withCheckOffs };
