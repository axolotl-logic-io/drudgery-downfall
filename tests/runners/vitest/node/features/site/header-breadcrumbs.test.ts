// Tests for public Timer and signed-in trails. The read of the grimoire's
// page returns the same values an acting user would see.

import { describe, expect, test, vi } from "vitest";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  headerBreadcrumbs,
  publicBreadcrumbs,
} from "@/components/features/site/header-breadcrumbs.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import type { GrimoireSection } from "@/server/features/grimoires/grimoire-page-reads.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";

const MORNINGS_ID = sampleGrimoireId("006b3300-e390-4fc8-b13c-5ff46ebf9400");
const MORNINGS: Grimoire = {
  id: MORNINGS_ID,
  name: "Mornings",
  createdAt: new Date("2026-10-09T12:00:00Z"),
  status: "active",
  sharing: { kind: "private" },
};

const CHORES: Passage = {
  id: PASSAGE_ID.parse("4c1c0f2e-5f5a-4a49-9c51-3b0c8f6a2d10"),
  name: "Chores",
  type: "task",
};
const READING: Passage = {
  id: PASSAGE_ID.parse("9f0e2c44-1d2b-4e8a-a7c3-6b5d4e3f2a19"),
  name: "Reading",
  type: "zotero-collection",
};

const OVERVIEW: GrimoireSection = {
  kind: "overview",
  folio: { passages: [], pins: [], tallies: undefined },
  moveGrimoires: [],
};
const WORD_GOAL = 2000;

// An essay's own page.
function essaySection(passage: Passage): GrimoireSection {
  return {
    kind: "essay",
    passage,
    essay: {
      wordGoal: WORD_GOAL,
      today: "2026-12-18",
      nodes: [],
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
    vi.fn<
      typeof import("@/server/features/grimoires/grimoire-page-reads.ts").readGrimoirePage
    >(),
}));
vi.mock(
  import("@/server/features/grimoires/grimoire-page-reads.ts"),
  () => reads,
);

// Has the grimoire Mornings open at section.
function openMornings(section: GrimoireSection): void {
  reads.readGrimoirePage.mockResolvedValue({ grimoire: MORNINGS, section });
}

const MEMBER = { id: USER_ID.parse("00000000-0000-4000-8000-000000000001") };
// The trail that a signed-in user gets at a path.
async function trailAt(
  path: readonly string[],
  query?: Readonly<Record<string, string>>,
): Promise<readonly unknown[]> {
  const { breadcrumbs } = await headerBreadcrumbs(MEMBER, path, query);
  return breadcrumbs;
}

const HOME = { label: "Home", href: "/" };
const GRIMOIRES = { label: "Grimoires", href: "/grimoires" };
// Every Timer page: the page, a link to the former global timer, a link that
// names no timer, a shared timer, and the old setup page.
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
    await expect(
      Promise.all(TIMER_PATHS.map((path) => trailAt(path))),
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
    expect(reads.readGrimoirePage).not.toHaveBeenCalled();
  });

  test.for(grimoires.status.enumValues)(
    "a %s grimoire's Overview crumb carries its details",
    async (status) => {
      const grimoire = { ...MORNINGS, status };
      reads.readGrimoirePage.mockResolvedValue({
        grimoire,
        section: OVERVIEW,
      });

      await expect(trailAt(["grimoires", MORNINGS_ID])).resolves.toStrictEqual([
        HOME,
        GRIMOIRES,
        { label: "Mornings", overview: grimoire },
      ]);
      expect(reads.readGrimoirePage).toHaveBeenCalledWith(
        MEMBER.id,
        MORNINGS_ID,
        {
          section: "overview",
          citing: false,
        },
      );
    },
  );

  const readingSection = {
    kind: "zotero",
    passage: READING,
    zotero: {
      passage: READING,
      collectionName: "Reading",
      checkable: false,
      syncedAt: new Date("2026-12-18T12:00:00Z"),
      unavailable: undefined,
      lastSync: { kind: "synced", at: "2026-12-18T12:00:00Z" },
      references: [],
    },
  } as const;
  const choresSection = {
    kind: "list",
    passage: CHORES,
    contents: [],
    moveGrimoires: [],
  } as const;

  test.for([choresSection, readingSection])(
    "a $passage.name passage's breadcrumb names it under its grimoire",
    async (section) => {
      const { passage } = section;
      openMornings(section);

      await expect(
        trailAt(["grimoires", MORNINGS_ID], {
          section: passage.id,
        }),
      ).resolves.toStrictEqual([
        HOME,
        GRIMOIRES,
        { label: "Mornings", href: `/grimoires/${MORNINGS_ID}` },
        { label: passage.name },
      ]);
      expect(reads.readGrimoirePage).toHaveBeenCalledWith(
        MEMBER.id,
        MORNINGS_ID,
        {
          section: passage.id,
          citing: false,
        },
      );
    },
  );

  test("a missing passage's trail ends at its grimoire's Overview", async () => {
    openMornings({ kind: "missing" });

    await expect(
      trailAt(["grimoires", MORNINGS_ID], {
        section: CHORES.id,
      }),
    ).resolves.toStrictEqual([
      HOME,
      GRIMOIRES,
      { label: "Mornings", overview: MORNINGS },
    ]);
  });

  test("an essay's crumb carries its word goal, and its paragraph editor's doesn't", async () => {
    const essay: Passage = { ...CHORES, name: "Rivers", type: "essay" };
    openMornings(essaySection(essay));
    async function lastCrumb(
      query: Readonly<Record<string, string>>,
    ): Promise<unknown> {
      const trail = await trailAt(["grimoires", MORNINGS_ID], {
        section: essay.id,
        ...query,
      });
      return trail.at(-1);
    }

    await expect(lastCrumb({})).resolves.toStrictEqual({
      label: "Rivers",
      essay: {
        address: { grimoireId: MORNINGS_ID, essayId: essay.id },
        wordGoal: WORD_GOAL,
      },
    });
    await expect(
      lastCrumb({ paragraph: crypto.randomUUID() }),
    ).resolves.toStrictEqual({ label: "Rivers" });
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
      trailAt(["grimoires", MORNINGS_ID], {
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
    openMornings(essaySection(essay));

    await expect(
      trailAt(["grimoires", MORNINGS_ID], {
        section: essay.id,
        export: "1",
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

  test("exposes no private name or parent for foreign or unknown ids", async () => {
    reads.readGrimoirePage.mockResolvedValue(undefined);
    const trails = await Promise.all(
      ["grimoires", "settings", "missing"].map((section) =>
        trailAt([section, "foreign"]),
      ),
    );

    expect(trails).toStrictEqual(trails.map(() => []));
    expect(reads.readGrimoirePage).toHaveBeenCalledWith(MEMBER.id, "foreign", {
      section: "overview",
      citing: false,
    });
    await expect(trailAt(["missing"])).resolves.toStrictEqual([]);
  });

  test("deeper grimoire paths have no trail", async () => {
    await expect(
      trailAt(["grimoires", "grimoire", "notes"]),
    ).resolves.toStrictEqual([]);
    expect(reads.readGrimoirePage).not.toHaveBeenCalled();
  });
});
