import { expect, test } from "vitest";
import { seedSkirmish } from "#tests/shared/test-database/stored-skirmish-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { joinSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";

const GUESTS = 30;

test("many people can join a skirmish at the same time", async () => {
  const code = await seedSkirmish(await testUser());
  const guests = await Array.fromAsync({ length: GUESTS }, () => testUser());
  const joined = await Promise.all(
    guests.map(({ id }, index) => joinSkirmish(id, { code, nickname: `Mabel ${index}` })),
  );
  expect(joined).toStrictEqual(guests.map(() => ({ kind: "saved" })));
});
