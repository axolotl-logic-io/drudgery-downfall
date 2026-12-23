// What a grimoire's page and header read in a browser test, which has no
// database: the grimoire and the section that is open.
import { vi } from "vitest";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  type GrimoireSection,
  readGrimoirePage,
} from "@/server/db/features/grimoires/grimoire-page-reads.ts";
import { FOX_GRIMOIRE } from "../app/page-fixtures.ts";

type EssaySection = Extract<GrimoireSection, { kind: "essay" }>;

function mockGrimoirePage(
  section: GrimoireSection,
  grimoire: Grimoire = FOX_GRIMOIRE,
): void {
  vi.mocked(readGrimoirePage).mockResolvedValue({ grimoire, section });
}

// Has the page open an essay that is empty but for the content given.
function mockEssayPage(
  passage: Passage,
  content: Partial<EssaySection["essay"]>,
  grimoire?: Grimoire,
): void {
  mockGrimoirePage(
    {
      kind: "essay",
      passage: { ...passage, type: "essay" },
      essay: {
        wordGoal: null,
        today: "2026-11-18",
        nodes: [],
        citations: [],
        edited: [],
        days: [],
        notes: [],
        collections: [],
        ...content,
      },
    },
    grimoire,
  );
}

export { mockEssayPage, mockGrimoirePage };
