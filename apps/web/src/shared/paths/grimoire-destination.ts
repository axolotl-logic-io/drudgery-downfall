import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import type { GrimoireView } from "@/domain/features/grimoires/grimoire-view.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { parseParagraphTarget } from "@/shared/text/essays/paragraph.ts";

type SearchParameters = Readonly<Record<string, unknown>>;

// What the address of a grimoire's page opens.
interface GrimoireDestination {
  readonly view: GrimoireView;
  // The paragraph to edit, or where a new one goes, in an essay.
  readonly target: ParagraphTarget | undefined;
  readonly exporting: boolean;
  // Overview with its Zotero setup open.
  readonly settingUpZotero: boolean;
}

function sectionOf(section: unknown): GrimoireView["section"] {
  if (section === "members") {
    return section;
  }
  return PASSAGE_ID.safeParse(section).data ?? "overview";
}

// The page and its header both take their destination from here. Their equal
// views let Next answer both from one read, so neither may build its own.
function grimoireDestination({
  section,
  paragraph,
  after,
  inside,
  export: exported,
}: SearchParameters): GrimoireDestination {
  const isExporting = exported === "1";
  const target = parseParagraphTarget(paragraph, after, inside);
  return {
    view: {
      section: sectionOf(section),
      citing: target !== undefined && !isExporting,
    },
    target,
    exporting: isExporting,
    settingUpZotero: section === "zotero",
  };
}

export type { GrimoireDestination, SearchParameters };
export { grimoireDestination };
