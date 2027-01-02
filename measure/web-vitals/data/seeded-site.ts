import {
  type AccountData,
  accountData,
  sampleEssay,
  writeAndReadPassage,
} from "#samples/account-data.ts";
import { giveLure } from "#samples/lures.ts";
import { addMember } from "#samples/members.ts";
import { GNOME } from "#samples/monsters.ts";
import { startingPassages } from "#samples/page-reads.ts";
import { requireCondition } from "#samples/require-condition.ts";
import { sampleUser } from "#samples/users.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { addEssayNote } from "@/server/features/essays/essay-note-writes.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import type { PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { USER_NAME_MAX } from "@/shared/constants/accounts.ts";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";
import { PASSAGE_WORD_MAX, TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { daysFromNow } from "./days-from-now.ts";
import { seedFight } from "./fights.ts";
import { seedSkirmish } from "./skirmishes.ts";

interface SiteSize {
  readonly goals: number;
  readonly members: number;
  readonly essays: number;
  /** How many items each collection and essay has. */
  readonly items: number;
  readonly named: (words: string, max: number) => string;
}

function asWritten(words: string): string {
  return words;
}

type ItemSize = Pick<SiteSize, "named" | "items">;

interface SeededSite {
  readonly account: User;
  /** Someone with a goal who isn't in a fight. */
  readonly resting: User;
  readonly goal: GoalId;
  readonly habit: TaskId;
  readonly tasks: PassageId;
  readonly task: TaskId;
  readonly essay: PassageId;
  readonly paragraph: ParagraphView["id"];
  /** The one that the account hosts. */
  readonly skirmish: SkirmishCode;
  /** One that the account has not joined. */
  readonly otherSkirmish: SkirmishCode;
}

const SMALL: SiteSize = {
  goals: 1,
  members: 0,
  essays: 1,
  items: 1,
  named: asWritten,
};
const LARGE: SiteSize = {
  goals: 3,
  members: 3,
  essays: 3,
  items: 12,
  named: asWritten,
};
const TIMER = { workMinutes: 50, breakMinutes: 10 };

async function makeInTurn<Made>(
  count: number,
  make: (index: number) => Promise<Made>,
): Promise<Made> {
  const [first] = await Array.fromAsync({ length: count }, async (_, index) => ({
    made: await make(index),
  }));
  requireCondition(first !== undefined, "The seed makes at least one");
  return first.made;
}

async function fillEssay(
  account: User,
  address: EssayAddress,
  { items, named }: ItemSize,
): Promise<ParagraphView["id"]> {
  return await makeInTurn(items, async (number) => {
    await changeOutline(account.id, address, {
      place: { kind: "end" },
      kind: "add",
      node: {
        kind: "section",
        name: named(`Part ${number}`, PASSAGE_WORD_MAX),
      },
    });
    await addEssayNote(account.id, address, named(`Note ${number}`, TASK_LINE_MAX));
    const saved = await saveParagraph(account.id, address, {
      place: { kind: "end" },
      text: named("The river rose.", TASK_LINE_MAX),
    });
    requireCondition(
      saved.kind === "saved" && saved.current !== undefined,
      "The paragraph was not saved",
    );
    return saved.current.id;
  });
}

async function seedEssays(
  account: User,
  goal: GoalId,
  size: SiteSize,
): Promise<Pick<SeededSite, "essay" | "paragraph">> {
  return await makeInTurn(size.essays, async (index) => {
    const address = await sampleEssay(
      account.id,
      goal,
      size.named(`Floods ${index}`, PASSAGE_WORD_MAX),
    );
    return { essay: address.essayId, paragraph: await fillEssay(account, address, size) };
  });
}

async function fillTasks(
  account: User,
  address: PassageAddress,
  { items, named }: ItemSize,
): Promise<TaskId> {
  const { goalId, passageId } = address;
  return await makeInTurn(items, async (number) => {
    const { passage } = await writeAndReadPassage(account.id, goalId, passageId, {
      kind: "add",
      text: named(`Water the ferns ${number}`, TASK_LINE_MAX),
    });
    const added = passage?.tasks.at(-1);
    requireCondition(added !== undefined, "The task was not saved");
    return added.id;
  });
}

async function fillGoal(
  account: User,
  goal: GoalId,
  size: SiteSize,
): Promise<Omit<SeededSite, "account" | "otherSkirmish" | "resting" | "skirmish">> {
  await Promise.all(
    Array.from({ length: size.members }, async () => {
      const member = await sampleUser();
      await saveUserName(member.id, size.named("Mabel", USER_NAME_MAX));
      await addMember(account, goal, member);
    }),
  );
  const { habits, tasks } = await startingPassages(account.id, goal);
  const [habit, task] = await Promise.all([
    fillTasks(account, { goalId: goal, passageId: habits.id }, size),
    fillTasks(account, { goalId: goal, passageId: tasks.id }, size),
  ]);
  return {
    goal,
    habit,
    tasks: tasks.id,
    task,
    ...(await seedEssays(account, goal, size)),
  };
}

function largeAccountData(account: User): AccountData {
  const data = accountData(account);
  return {
    ...data,
    goal: async (...details): Promise<Goal> => {
      const goal = await data.goal(...details);
      await fillGoal(account, goal.id, LARGE);
      return goal;
    },
  };
}

async function seedSkirmishes(
  account: User,
  { members, named }: SiteSize,
): Promise<Pick<SeededSite, "skirmish" | "otherSkirmish">> {
  const goal = named("Lakeside", GOAL_NAME_MAX);
  const guests = await Array.fromAsync({ length: members }, async () => {
    const guest = await sampleUser();
    await saveUserName(guest.id, named("Mabel", USER_NAME_MAX));
    return guest;
  });
  return {
    skirmish: await seedSkirmish(account, { guests, goal }),
    otherSkirmish: await seedSkirmish(await sampleUser()),
  };
}

async function seedResting(size: SiteSize): Promise<User> {
  const resting = await sampleUser();
  await saveUserName(resting.id, size.named("Stan", USER_NAME_MAX));
  const { id } = await accountData(resting).goal(size.named("Hollow", GOAL_NAME_MAX));
  await fillGoal(resting, id, size);
  await giveLure(resting.id, GNOME.id);
  await seedFight(resting, GNOME.id, daysFromNow(-2), { fledAt: daysFromNow(-1) });
  return resting;
}

async function seedSite(account: User, size: SiteSize): Promise<SeededSite> {
  const first = await makeInTurn(size.goals, async (index) => {
    const { id } = await accountData(account).goal(
      size.named(`Fern garden ${index}`, GOAL_NAME_MAX),
    );
    return await fillGoal(account, id, size);
  });
  await saveUserName(account.id, size.named("Dipper", USER_NAME_MAX));
  await startCurrentTimer(account.id, TIMER);
  return {
    account,
    resting: await seedResting(size),
    ...first,
    ...(await seedSkirmishes(account, size)),
  };
}

export type { SeededSite };
export { fillEssay, LARGE, largeAccountData, SMALL, seedSite };
