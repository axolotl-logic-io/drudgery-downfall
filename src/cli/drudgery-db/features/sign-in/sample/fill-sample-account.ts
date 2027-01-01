import { eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addInvitee, addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { pinGoal } from "@/server/features/goals/goal-pin-writes.ts";
import { changeGoalStatus, startGoal } from "@/server/features/goals/goal-writes.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { startSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { goalPostponements } from "@/server/shared/db/tables/goal-postponements.ts";
import { goalStatusChanges } from "@/server/shared/db/tables/goal-status-changes.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { systemNow } from "@/shared/clock.ts";
import { fillSampleEssay, fillSampleReading } from "./fill-sample-essay.ts";
import {
  ADDED_HOUR,
  type FilledGoal,
  fillSampleItems,
  type TodaysHabit,
} from "./fill-sample-items.ts";
import type { SampleGoal } from "./sample-goal.ts";
import { SAMPLE_GOALS } from "./sample-goals.ts";
import { pastMoment, type SampleClock } from "./sample-history.ts";

const TIMER = { workMinutes: 25, breakMinutes: 5 };
const HOME_PINS: readonly HomePin[] = [
  { id: "inbox", row: 0 },
  { id: "goals", row: 0 },
  { id: "recurring", row: 1 },
  { id: "vitals", row: 2 },
  { id: "fight", row: 2 },
  { id: "consistency", row: 3 },
];
const MONSTER = "minotaur";
const ENDED_HOUR = 20;

async function namedUser(name: string): Promise<User> {
  const user = await testUser();
  await saveUserName(user.id, name);
  return user;
}

async function startSampleGoal(owner: User, sample: SampleGoal): Promise<GoalId> {
  const { name, motivation, habits } = sample;
  const started = await startGoal(owner.id, {
    submissionId: crypto.randomUUID(),
    name: GOAL_NAME.parse(name),
    motivation,
    habits: habits.filter(({ schedule }) => schedule === undefined).map(({ text }) => text),
  });
  requireTestCondition(started.kind === "saved", `“${name}” was not started`);
  return started.id;
}

async function pin(owner: User, goalId: GoalId, passageId: PassageId): Promise<void> {
  const pinned = await pinPassage(owner.id, goalId, passageId, true);
  requireTestCondition(pinned.kind === "saved", "The collection was not pinned");
}

async function shareGoal(
  { clock, goalId, people: { owner, Mabel, Soos } }: FilledGoal,
  started: number,
): Promise<void> {
  await addMember(owner, goalId, Mabel);
  await addMember(owner, goalId, Soos);
  await addInvitee(owner, goalId, await namedUser("Wendy"));
  await getDb()
    .update(goalMembers)
    .set({ joinedAt: pastMoment(clock, started, { hour: ENDED_HOUR }) })
    .where(eq(goalMembers.goalId, goalId));
}

async function endGoal(
  { clock, goalId, people: { owner } }: FilledGoal,
  { status, age }: NonNullable<SampleGoal["ended"]>,
): Promise<void> {
  const ended = await changeGoalStatus(owner.id, goalId, status);
  requireTestCondition(ended.kind === "saved", `The goal was not ${status}`);
  const at = pastMoment(clock, age, { hour: ENDED_HOUR });
  await getDb()
    .update(goalStatusChanges)
    .set({ changedAt: at })
    .where(eq(goalStatusChanges.goalId, goalId));
  await getDb()
    .update(goalPostponements)
    .set({ startedAt: at })
    .where(eq(goalPostponements.goalId, goalId));
}

async function fillSampleGoal(
  clock: SampleClock,
  people: FilledGoal["people"],
  sample: SampleGoal,
): Promise<readonly TodaysHabit[]> {
  const { owner } = people;
  const goalId = await startSampleGoal(owner, sample);
  const filled = { clock, goalId, people, ended: sample.ended?.age };
  const { tallies, today } = await fillSampleItems(filled, sample);
  if (sample.showsTallies === true) {
    await pin(owner, goalId, tallies);
  }
  await Array.fromAsync((sample.essays ?? []).entries(), async ([place, essay]) => {
    const essayId = await fillSampleEssay(clock, owner, goalId, essay);
    if (place === 0) {
      await pin(owner, goalId, essayId);
    }
  });
  if (sample.reading !== undefined) {
    await pin(owner, goalId, await fillSampleReading(clock, owner, goalId, sample.reading));
  }
  if (sample.isShared === true) {
    await shareGoal(filled, sample.started);
  }
  if (sample.isPinned === true) {
    await pinGoal(owner.id, goalId, true);
  }
  await getDb()
    .update(goals)
    .set({ createdAt: pastMoment(clock, sample.started, { hour: ADDED_HOUR }) })
    .where(eq(goals.id, goalId));
  if (sample.ended !== undefined) {
    await endGoal(filled, sample.ended);
  }
  return today;
}

/** Starts a fight, then does today's habits as the site does, so they hit. */
async function fightWithHabits(owner: User, habits: readonly TodaysHabit[]): Promise<void> {
  const fight = await startSkirmish(owner.id, {
    monster: MONSTER,
    nickname: owner.name ?? "Developer",
    timer: undefined,
  });
  requireTestCondition(fight.kind === "saved", "The fight did not start");
  await Array.fromAsync(habits, async ({ goalId, passageId, id, times }) => {
    await Array.fromAsync({ length: times }, () =>
      writePassageContents(owner.id, goalId, passageId, { kind: "check", id, checkedOff: true }),
    );
  });
}

/**
 * Gives an account goals in every status, with weeks of history. The goals'
 * habits go well, slow down or have just started.
 */
async function fillSampleAccount(owner: User): Promise<void> {
  const clock = { now: systemNow(), timeZone: owner.timeZone };
  const people = { owner, Mabel: await namedUser("Mabel"), Soos: await namedUser("Soos") };
  const today = await Array.fromAsync(SAMPLE_GOALS, (sample) =>
    fillSampleGoal(clock, people, sample),
  );
  await fightWithHabits(owner, today.flat());
  await startCurrentTimer(owner.id, TIMER);
  await getDb().update(users).set({ homePins: HOME_PINS }).where(eq(users.id, owner.id));
}

export { fillSampleAccount };
