import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { giveLure } from "#tests/shared/test-database/stored-lure-test-kit.ts";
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
  const data = testData(host);
  await data.task(await data.goal(goal), "Stretch", "daily");
  const started = await startSkirmish(host.id, {
    monster: MINOTAUR.id,
    timer: DURATIONS,
  });
  requireTestCondition(started.kind === "saved", "The skirmish did not start");
  const { code } = started;
  for (const guest of guests) {
    const joined = await joinSkirmish(guest.id, code);
    requireTestCondition(joined.kind === "saved", "The guest did not join");
  }
  return code;
}

export { seedSkirmish };
