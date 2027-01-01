import { describe, expect, test, vi } from "vitest";
import { SIGNED_IN_USER as MEMBER } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { zoteroPassage } from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { GrimoireSection } from "@/server/features/grimoires/grimoire-page-reads.ts";
import { headerBreadcrumbs, publicBreadcrumbs } from "@/web/features/site/header-breadcrumbs.ts";

const MORNINGS_ID = sampleGrimoireId("006b3300-e390-4fc8-b13c-5ff46ebf9400");
const MORNINGS: Grimoire = {
  id: MORNINGS_ID,
  name: "Mornings",
  createdAt: new Date("2026-10-09T12:00:00Z"),
  status: "active",
  sharing: { kind: "private" },
};

const CHORES: Passage = {
  id: samplePassageId("4c1c0f2e-5f5a-4a49-9c51-3b0c8f6a2d10"),
  name: "Chores",
  type: "task",
};

const RIVERS: Passage = { ...CHORES, name: "Rivers", type: "essay" };

const OVERVIEW: GrimoireSection = {
  kind: "overview",
  folio: { passages: [], pins: [], tallies: undefined },
  moveGrimoires: [],
};
const WORD_GOAL = 2000;

const PARAGRAPH = {
  id: sampleNodeId(),
  kind: "paragraph",
  parentId: null,
  content: "The roads closed.",
  version: 0,
} as const;

function essaySection(passage: Passage): GrimoireSection {
  return {
    kind: "essay",
    passage,
    essay: {
      wordGoal: WORD_GOAL,
      today: "2026-12-18",
      nodes: [PARAGRAPH],
      citations: [],
      edited: [],
      days: [],
      notes: [],
      collections: [],
    },
  };
}

const reads = vi.hoisted(() => ({
  readGrimoirePage:
    vi.fn<typeof import("@/server/features/grimoires/grimoire-page-reads.ts").readGrimoirePage>(),
}));
vi.mock(import("@/server/features/grimoires/grimoire-page-reads.ts"), () => reads);

function openMornings(section: GrimoireSection): void {
  reads.readGrimoirePage.mockResolvedValue({ grimoire: MORNINGS, section });
}

async function trailAt(
  path: readonly string[],
  query?: Readonly<Record<string, string>>,
): Promise<readonly unknown[]> {
  const { breadcrumbs } = await headerBreadcrumbs(MEMBER, path, query);
  return breadcrumbs;
}

const HOME = { label: t("home.heading"), href: "/" };
const GRIMOIRES = { label: t("grimoiresPage.name"), href: "/grimoires" };
const TIMER = { label: t("timer.heading") };
const TIMER_PATHS = [
  ["timer"],
  ["timer", "25", "15", "0"],
  ["timer", "25"],
  ["timer", "user", "x"],
  ["timer", "setup"],
];

describe("header breadcrumbs", () => {
  test("gives Home no trail, since its band shows places", async () => {
    await expect(trailAt([])).resolves.toStrictEqual([]);
  });

  test("every Timer page's trail is Home, then Timer", async () => {
    await expect(Promise.all(TIMER_PATHS.map((path) => trailAt(path)))).resolves.toStrictEqual(
      TIMER_PATHS.map(() => [HOME, TIMER]),
    );
  });

  test("a fight has one trail, whether or not it has started", async () => {
    const fight = { label: t("fights.heading") };

    await expect(
      Promise.all([["fight"], ["s", "7KQ4MX"]].map((path) => trailAt(path))),
    ).resolves.toStrictEqual([
      [HOME, fight],
      [HOME, fight],
    ]);
    expect(publicBreadcrumbs(t, ["s", "7KQ4MX"])).toStrictEqual([fight]);
  });

  test("the steps to a new fight sit under Fight", async () => {
    const fight = { label: t("fights.heading"), href: "/fight" };
    const live = { label: t("fights.modes.live.name") };

    await expect(trailAt(["fight", "live"])).resolves.toStrictEqual([HOME, fight, live]);
    await expect(trailAt(["fight", "live", "gnome"])).resolves.toStrictEqual([
      HOME,
      fight,
      { ...live, href: "/fight/live" },
      { label: t("skirmish.startHeading") },
    ]);
  });

  test("a signed-out visitor gets the Credits' trail", () => {
    expect(publicBreadcrumbs(t, ["credits"])).toStrictEqual([{ label: t("credits.heading") }]);
  });

  test("a signed-out visitor gets the Timer's trails and no other", () => {
    expect(TIMER_PATHS.map((path) => publicBreadcrumbs(t, path))).toStrictEqual(
      TIMER_PATHS.map(() => [TIMER]),
    );
    expect(
      [["grimoires"], ["grimoires", "x"], [], ["settings"]].map((path) =>
        publicBreadcrumbs(t, path),
      ),
    ).toStrictEqual([[], [], [], []]);
    expect(reads.readGrimoirePage).not.toHaveBeenCalled();
  });

  test("a grimoire's Overview crumb carries its details", async () => {
    openMornings(OVERVIEW);

    await expect(trailAt(["grimoires", MORNINGS_ID])).resolves.toStrictEqual([
      HOME,
      GRIMOIRES,
      { label: "Mornings", overview: MORNINGS },
    ]);
    expect(reads.readGrimoirePage).toHaveBeenCalledWith(MEMBER.id, MORNINGS_ID, {
      section: "overview",
      citing: false,
    });
  });

  test("a list passage's breadcrumb names it under its grimoire and carries its settings", async () => {
    openMornings({
      kind: "list",
      passage: CHORES,
      contents: [],
      moveGrimoires: [],
    });

    await expect(
      trailAt(["grimoires", MORNINGS_ID], { section: CHORES.id }),
    ).resolves.toStrictEqual([
      HOME,
      GRIMOIRES,
      { label: "Mornings", href: `/grimoires/${MORNINGS_ID}` },
      {
        label: "Chores",
        passage: {
          id: CHORES.id,
          settings: {
            grimoireId: MORNINGS_ID,
            passage: CHORES,
            grimoires: [],
            count: 0,
          },
        },
      },
    ]);
    expect(reads.readGrimoirePage).toHaveBeenCalledWith(MEMBER.id, MORNINGS_ID, {
      section: CHORES.id,
      citing: false,
    });
  });

  test("a missing passage's trail ends at its grimoire's Overview", async () => {
    openMornings({ kind: "missing" });

    await expect(
      trailAt(["grimoires", MORNINGS_ID], {
        section: CHORES.id,
      }),
    ).resolves.toStrictEqual([HOME, GRIMOIRES, { label: "Mornings", overview: MORNINGS }]);
  });

  test.each([
    { shown: "an essay", query: {} },
    {
      shown: "a paragraph that is gone",
      query: { paragraph: sampleNodeId() },
    },
    {
      shown: "a new paragraph whose place is gone",
      query: { paragraph: "new", after: sampleNodeId() },
    },
  ])("the crumb for $shown carries the essay's settings", async ({ query }) => {
    openMornings(essaySection(RIVERS));
    const trail = await trailAt(["grimoires", MORNINGS_ID], {
      section: RIVERS.id,
      ...query,
    });

    expect(trail.at(-1)).toStrictEqual({
      label: "Rivers",
      passage: {
        id: RIVERS.id,
        settings: {
          essay: { grimoireId: MORNINGS_ID, essayId: RIVERS.id },
          title: "Rivers",
          wordGoal: WORD_GOAL,
        },
      },
    });
  });

  test("a Zotero list's crumb carries its settings, except for a member who joined", async () => {
    const passage: Passage = {
      ...CHORES,
      name: "Reading",
      type: "zotero-collection",
    };
    const zotero = { ...zoteroPassage(), passage };
    const section: GrimoireSection = { kind: "zotero", passage, zotero };
    async function lastCrumb(): Promise<unknown> {
      const trail = await trailAt(["grimoires", MORNINGS_ID], {
        section: passage.id,
      });
      return trail.at(-1);
    }

    openMornings(section);

    await expect(lastCrumb()).resolves.toStrictEqual({
      label: "Reading",
      passage: {
        id: passage.id,
        settings: {
          grimoireId: MORNINGS_ID,
          zotero: {
            passage,
            collectionName: zotero.collectionName,
            checkable: zotero.checkable,
          },
        },
      },
    });

    reads.readGrimoirePage.mockResolvedValue({
      grimoire: {
        ...MORNINGS,
        sharing: { kind: "joined", owner: "Owner" },
      },
      section,
    });

    await expect(lastCrumb()).resolves.toStrictEqual({ label: "Reading" });
  });

  test("the Members page sits under its grimoire", async () => {
    openMornings({
      kind: "members",
      people: {
        owner: { id: MEMBER.id, displayName: "Owner" },
        members: [],
        invited: [],
      },
    });

    await expect(
      trailAt(["grimoires", MORNINGS_ID], { section: "members" }),
    ).resolves.toStrictEqual([
      HOME,
      GRIMOIRES,
      { label: "Mornings", href: `/grimoires/${MORNINGS_ID}` },
      { label: t("grimoireMembers.heading") },
    ]);
  });

  test.each([
    { name: t("essay.export"), query: { export: "1" } },
    { name: t("essay.paragraphHeading"), query: { paragraph: PARAGRAPH.id } },
    { name: t("essay.paragraphHeading"), query: { paragraph: "new" } },
  ])("an essay's page sits under the essay: $query", async ({ name, query }) => {
    openMornings(essaySection(RIVERS));

    await expect(
      trailAt(["grimoires", MORNINGS_ID], { section: RIVERS.id, ...query }),
    ).resolves.toStrictEqual([
      HOME,
      GRIMOIRES,
      { label: "Mornings", href: `/grimoires/${MORNINGS_ID}` },
      {
        label: "Rivers",
        href: `/grimoires/${MORNINGS_ID}?section=${RIVERS.id}`,
      },
      { label: name },
    ]);
  });

  test("exposes no private name or parent for foreign or unknown ids", async () => {
    reads.readGrimoirePage.mockResolvedValue(undefined);
    const trails = await Promise.all(
      ["grimoires", "settings", "missing"].map((section) => trailAt([section, "foreign"])),
    );

    expect(trails).toStrictEqual(trails.map(() => []));
    expect(reads.readGrimoirePage).toHaveBeenCalledWith(MEMBER.id, "foreign", {
      section: "overview",
      citing: false,
    });
    await expect(trailAt(["missing"])).resolves.toStrictEqual([]);
  });

  test("deeper grimoire paths have no trail", async () => {
    await expect(trailAt(["grimoires", "grimoire", "notes"])).resolves.toStrictEqual([]);
    expect(reads.readGrimoirePage).not.toHaveBeenCalled();
  });
});
