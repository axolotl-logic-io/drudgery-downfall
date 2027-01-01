import { expect, test } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { seedSkirmish } from "#tests/shared/test-database/stored-skirmish-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { readSkirmish } from "@/server/features/skirmishes/skirmish-reads.ts";

test("a fight shows each fighter's name on the site, as it is now", async () => {
  const [host, guest] = [await testUser(), await testUser()];
  await saveUserName(host.id, "Dipper");
  await saveUserName(guest.id, "Mabel");
  const code = await seedSkirmish(host, { guests: [guest] });
  await saveUserName(guest.id, "Waddles");

  const view = await readSkirmish(code);

  expect(view?.host?.name).toBe("Dipper");
  expect(view?.fighters.map(({ name }) => name).toSorted()).toStrictEqual(["Dipper", "Waddles"]);
  expect(view?.log).toContainEqual(
    expect.objectContaining({
      kind: "joined",
      fighter: expect.objectContaining({ name: "Waddles" }),
    }),
  );
});

test("a fight never shows the email address of someone who has no name", async () => {
  const host = await testUser();

  const view = await readSkirmish(await seedSkirmish(host));

  requireTestCondition(view !== undefined, "The fight was not read");
  expect(view.host?.name).toBe(t("skirmish.unnamed"));
  expect(JSON.stringify(view)).not.toContain(host.email);
});
