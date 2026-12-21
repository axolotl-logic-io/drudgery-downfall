// Tests for public Timer and signed-in trails. The quest and scroll stores
// return the same values an acting user would see.

import { describe, expect, test, vi } from "vitest";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import {
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/server/views/site/header-breadcrumbs.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import { parseUserId, type UserId } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";

const MORNINGS_ID = grimoireIdFixture("006b3300-e390-4fc8-b13c-5ff46ebf9400");
const MORNINGS: Grimoire = {
  id: MORNINGS_ID,
  name: "Mornings",
  createdAt: new Date("2026-10-09T12:00:00Z"),
  status: "active",
  life: false,
  sharing: { kind: "private" },
};

const CHORES: Passage = {
  id: PASSAGE_ID.parse("4c1c0f2e-5f5a-4a49-9c51-3b0c8f6a2d10"),
  position: 0,
  name: "Chores",
  type: "task",
  version: 1,
};
const READING: Passage = {
  id: PASSAGE_ID.parse("9f0e2c44-1d2b-4e8a-a7c3-6b5d4e3f2a19"),
  position: 1,
  name: "Reading",
  type: "zotero-collection",
  version: 1,
};

const stores = vi.hoisted(() => ({
  getGrimoire:
    vi.fn<
      typeof import("@/server/reads/grimoires/grimoire-reads.ts").getGrimoire
    >(),
  readGrimoirePassage:
    vi.fn<
      typeof import("@/server/reads/passages/passage-reads.ts").readGrimoirePassage
    >(),
}));
vi.mock(import("@/server/reads/grimoires/grimoire-reads.ts"), () => ({
  getGrimoire: stores.getGrimoire,
}));
vi.mock(import("@/server/reads/passages/passage-reads.ts"), () => ({
  readGrimoirePassage: stores.readGrimoirePassage,
}));
const USER = parseUserId("00000000-0000-4000-8000-000000000001");

function signedIn(): { readonly id: UserId } {
  if (USER === undefined) {
    throw new Error("Invalid fixture user");
  }
  return { id: USER };
}

const MEMBER = signedIn();
const HOME = { label: "Home", href: "/" };
const GRIMOIRES = { label: "Grimoires", href: "/grimoires" };
// Every Timer page: the page, a global timer link, a link that names no
// schedule, a shared timer, and the old setup page.
const TIMER_PATHS = [
  ["timer"],
  ["timer", "25", "15", "0"],
  ["timer", "25", "0", "0"],
  ["timer", "user", "x"],
  ["timer", "setup"],
];

describe("header breadcrumbs", () => {
  test("gives Home no trail, since its band shows places", async () => {
    await expect(headerBreadcrumbs(MEMBER, [])).resolves.toStrictEqual([]);
  });

  test.each([
    { section: "grimoires", label: "Grimoires" },
    { section: "timer", label: "Timer" },
  ])("$label sits under Home", async ({ section, label }) => {
    await expect(headerBreadcrumbs(MEMBER, [section])).resolves.toStrictEqual([
      HOME,
      { label },
    ]);
  });

  test.each([
    { section: "profile", label: "Profile" },
    { section: "settings", label: "Settings" },
    { section: "credits", label: "Credits" },
  ])("$label is a top-level destination", async ({ section, label }) => {
    await expect(headerBreadcrumbs(MEMBER, [section])).resolves.toStrictEqual([
      { label },
    ]);
  });

  test("every Timer page's trail is Home, then Timer", async () => {
    await expect(
      Promise.all(TIMER_PATHS.map((path) => headerBreadcrumbs(MEMBER, path))),
    ).resolves.toStrictEqual(TIMER_PATHS.map(() => [HOME, { label: "Timer" }]));
  });

  test("a signed-out visitor gets the Credits' trail", () => {
    expect(publicBreadcrumbs(["credits"])).toStrictEqual([
      { label: "Credits" },
    ]);
  });

  test("a signed-out visitor gets the Timer's trails and no other", () => {
    expect(TIMER_PATHS.map((path) => publicBreadcrumbs(path))).toStrictEqual(
      TIMER_PATHS.map(() => [{ label: "Timer" }]),
    );
    expect(
      [["grimoires"], ["grimoires", "x"], [], ["settings"]].map((path) =>
        publicBreadcrumbs(path),
      ),
    ).toStrictEqual([[], [], [], []]);
    expect(stores.getGrimoire).not.toHaveBeenCalled();
  });

  test.each(quests.status.enumValues)(
    "a %s grimoire's Overview crumb carries its details",
    async (status) => {
      const grimoire = { ...MORNINGS, status };
      stores.getGrimoire.mockResolvedValue(grimoire);

      await expect(
        headerBreadcrumbs(MEMBER, ["grimoires", MORNINGS_ID]),
      ).resolves.toStrictEqual([
        HOME,
        GRIMOIRES,
        { label: "Mornings", overview: grimoire },
      ]);
      expect(stores.getGrimoire).toHaveBeenCalledWith(USER, MORNINGS_ID);
    },
  );

  test.each([CHORES, READING])(
    "a passage's breadcrumb names it under its grimoire",
    async (passage) => {
      stores.getGrimoire.mockResolvedValue(MORNINGS);
      stores.readGrimoirePassage.mockResolvedValue(passage);

      await expect(
        headerBreadcrumbs(MEMBER, ["grimoires", MORNINGS_ID], {
          section: passage.id,
        }),
      ).resolves.toStrictEqual([
        HOME,
        GRIMOIRES,
        { label: "Mornings", href: `/grimoires/${MORNINGS_ID}` },
        { label: passage.name },
      ]);
      expect(stores.readGrimoirePassage).toHaveBeenCalledWith(
        USER,
        MORNINGS_ID,
        passage.id,
      );
    },
  );

  test("the Members page sits under its grimoire", async () => {
    stores.getGrimoire.mockResolvedValue(MORNINGS);

    await expect(
      headerBreadcrumbs(MEMBER, ["grimoires", MORNINGS_ID], {
        section: "members",
      }),
    ).resolves.toStrictEqual([
      HOME,
      GRIMOIRES,
      { label: "Mornings", href: `/grimoires/${MORNINGS_ID}` },
      { label: "Members" },
    ]);
  });

  test("an essay's Export sits under the essay", async () => {
    const essay: Passage = { ...CHORES, name: "Rivers", type: "essay" };
    stores.getGrimoire.mockResolvedValue(MORNINGS);
    stores.readGrimoirePassage.mockResolvedValue(essay);

    await expect(
      headerBreadcrumbs(MEMBER, ["grimoires", MORNINGS_ID], {
        section: essay.id,
        exporting: true,
      }),
    ).resolves.toStrictEqual([
      HOME,
      GRIMOIRES,
      { label: "Mornings", href: `/grimoires/${MORNINGS_ID}` },
      {
        label: "Rivers",
        href: `/grimoires/${MORNINGS_ID}?section=${essay.id}`,
      },
      { label: "Export" },
    ]);
  });

  test("shows Home as the parent of Badlands", async () => {
    await expect(
      headerBreadcrumbs(MEMBER, ["badlands"]),
    ).resolves.toStrictEqual([HOME, { label: "Badlands" }]);
  });

  test("exposes no private name or parent for foreign or unknown ids", async () => {
    stores.getGrimoire.mockResolvedValue(undefined);
    const trails = await Promise.all(
      ["grimoires", "profile", "settings", "missing"].map((section) =>
        headerBreadcrumbs(MEMBER, [section, "foreign"]),
      ),
    );

    expect(trails).toStrictEqual(trails.map(() => []));
    expect(stores.getGrimoire).toHaveBeenCalledWith(USER, "foreign");
    await expect(headerBreadcrumbs(MEMBER, ["missing"])).resolves.toStrictEqual(
      [],
    );
  });

  test("deeper grimoire paths have no trail", async () => {
    await expect(
      headerBreadcrumbs(MEMBER, ["grimoires", "grimoire", "notes"]),
    ).resolves.toStrictEqual([]);
    expect(stores.getGrimoire).not.toHaveBeenCalled();
  });
});
