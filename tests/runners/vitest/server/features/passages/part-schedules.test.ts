import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { inboxName, readInbox } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import { zoteroGoal } from "#tests/shared/zotero/zotero-test-kit.ts";
import { saveEssayAction } from "@/actions/features/essays/essay-settings-actions.ts";
import {
  createZoteroPassageAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import type { HomePart } from "@/domain/features/home/home-items.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";

const WEEKEND = [6, 7];

async function partsOf(user: UserId): Promise<readonly HomePart[]> {
  return (await readHome(user)).parts;
}

describe("the days of an essay", () => {
  test("start empty, and are saved with its settings", async () => {
    const owner = await testUser();
    const { id: goalId } = await testData(owner).goal("Thesis");
    await signIn(owner);

    await expect(saveEssayAction(formOf({ goalId, name: "Rivers" }))).resolves.toMatchObject({
      kind: "saved",
    });
    const [essay] = await partsOf(owner.id);

    expect(essay).toMatchObject({ name: "Rivers", days: [] });
    await expect(readInbox(owner.id)).resolves.toStrictEqual([]);

    const fields = { goalId, essayId: essay?.id ?? "", name: "Rivers" };

    await expect(
      doesWriteExpireRead(
        () => partsOf(owner.id),
        () => saveEssayAction(formOf({ ...fields, days: EVERY_DAY.join(",") })),
      ),
    ).resolves.toBe(true);
    expect((await readInbox(owner.id)).map(inboxName)).toStrictEqual(["Rivers"]);

    await saveEssayAction(formOf({ ...fields, name: "Lakes" }));

    await expect(partsOf(owner.id)).resolves.toMatchObject([{ name: "Lakes", days: EVERY_DAY }]);

    await expect(saveEssayAction(formOf({ ...fields, days: "8" }))).resolves.toMatchObject({
      kind: "problem",
    });
    await saveEssayAction(formOf({ ...fields, days: "" }));

    await expect(partsOf(owner.id)).resolves.toMatchObject([{ days: [] }]);
  });
});

describe("the days of a Zotero list", () => {
  test("are saved when it's created and with its settings", async () => {
    const owner = await testUser();
    const { goalId, passageId, username } = await zoteroGoal(owner, { items: [] });
    const collectionKey = await steerZotero(username, { kind: "add-collection", name: "Later" });
    await signIn(owner);

    await expect(partsOf(owner.id)).resolves.toMatchObject([{ id: passageId, days: [] }]);

    await saveZoteroPassageSettingsAction(
      formOf({ goalId, passageId, name: "Reading", days: WEEKEND.join(",") }),
    );
    await createZoteroPassageAction(
      { kind: "idle" },
      formOf({ goalId, collectionKey, days: "1" }),
    ).catch(() => undefined);

    await expect(partsOf(owner.id)).resolves.toMatchObject([
      { name: "Reading", days: WEEKEND },
      { name: "Later", days: [1] },
    ]);
  });
});
