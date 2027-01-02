import { accountData } from "#samples/account-data.ts";
import { giveLure } from "#samples/lures.ts";
import { sampleMonster } from "#samples/monsters.ts";
import { requireCondition } from "#samples/require-condition.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import { joinSkirmish, startSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";

const MINOTAUR = sampleMonster("minotaur");
const DURATIONS = { workMinutes: 50, breakMinutes: 10 };

/** Starts a live fight with the Minotaur, whose host gets the lure and the task it takes. */
async function seedSkirmish(
  host: User,
  {
    guests = [],
    goal,
  }: {
    readonly guests?: readonly User[];
    readonly goal?: string;
  } = {},
): Promise<SkirmishCode> {
  await giveLure(host.id, MINOTAUR.id);
  const data = accountData(host);
  await data.task(await data.goal(goal), "Stretch", "daily");
  const started = await startSkirmish(host.id, {
    monster: MINOTAUR.id,
    timer: DURATIONS,
  });
  requireCondition(started.kind === "saved", "The skirmish did not start");
  const { code } = started;
  // One at a time, so that they join in the same order in every run.
  await Array.fromAsync(guests, async (guest) => {
    const joined = await joinSkirmish(guest.id, code);
    requireCondition(joined.kind === "saved", "The guest did not join");
  });
  return code;
}

export { seedSkirmish };
