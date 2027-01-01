import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import { circleStart } from "@/rules/features/experience/experience.ts";
import { joinSkirmish, startSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";

const MINOTAUR = sampleMonster("minotaur");
const DURATIONS = { workMinutes: 50, breakMinutes: 10 };

/** Starts a live fight with the Minotaur, whose host gets the experience and the task it takes. */
async function seedSkirmish(
  host: User,
  {
    guests = [],
    nickname = "Dipper",
    grimoire,
  }: {
    readonly guests?: readonly User[];
    readonly nickname?: string;
    readonly grimoire?: string;
  } = {},
): Promise<SkirmishCode> {
  await getDb()
    .insert(events)
    .values(
      Array.from({ length: circleStart(MINOTAUR.circle) }, () => ({
        userId: host.id,
        event: "adding",
        source: crypto.randomUUID(),
      })),
    );
  const data = testData(host);
  await data.task(await data.grimoire(grimoire), "Stretch", "daily");
  const started = await startSkirmish(host.id, {
    monster: MINOTAUR.id,
    nickname,
    timer: DURATIONS,
  });
  requireTestCondition(started.kind === "saved", "The skirmish did not start");
  const { code } = started;
  for (const guest of guests) {
    const joined = await joinSkirmish(guest.id, { code, nickname });
    requireTestCondition(joined.kind === "saved", "The guest did not join");
  }
  return code;
}

export { seedSkirmish };
