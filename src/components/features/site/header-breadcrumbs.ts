import type { Route } from "next";
import {
  type GrimoireDestination,
  grimoireDestination,
  type SearchParameters,
} from "@/components/features/grimoires/grimoire-destination.ts";
import type { Settings } from "@/components/features/passages/passage-settings-contract.ts";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import {
  GRIMOIRES_PATH,
  GRIMOIRES_SEGMENT,
  HOME_PATH,
} from "@/constants/shared/routes.ts";
import { SETTINGS_COPY } from "@/copy/features/accounts/settings.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CREDITS_COPY } from "@/copy/features/site/credits.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { paragraphEditor } from "@/server/features/essays/essay-view-reads.ts";
import {
  type GrimoirePage,
  type GrimoireSection,
  readGrimoirePage,
} from "@/server/features/grimoires/grimoire-page-reads.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

interface HeaderBreadcrumb extends Breadcrumb {
  readonly overview?: Grimoire;
  readonly passage?: {
    readonly id: PassageId;
    readonly settings: Settings;
  };
}

interface HeaderTrail {
  readonly breadcrumbs: readonly HeaderBreadcrumb[];
  readonly grimoireId?: GrimoireId;
  readonly hasEssayPanel?: boolean;
}

const HOME: Breadcrumb & { readonly href: Route } = {
  label: HOME_COPY.heading,
  href: HOME_PATH,
};
const GRIMOIRES: Breadcrumb & { readonly href: Route } = {
  label: GRIMOIRES_PAGE_COPY.name,
  href: GRIMOIRES_PATH,
};
const TIMER: Breadcrumb = { label: TIMER_COPY.heading };
const CREDITS: Breadcrumb = { label: CREDITS_COPY.heading };

const SECTION_TRAILS: ReadonlyMap<string, readonly HeaderBreadcrumb[]> =
  new Map([
    [GRIMOIRES_SEGMENT, [HOME, { label: GRIMOIRES.label }]],
    ["badlands", [HOME, { label: FIGHTS_COPY.badlands }]],
    ["settings", [{ label: SETTINGS_COPY.heading }]],
    ["credits", [CREDITS]],
  ]);

function publicBreadcrumbs(
  path: readonly string[],
): readonly HeaderBreadcrumb[] {
  if (path.length === 1 && path[0] === "credits") {
    return [CREDITS];
  }
  if (path[0] !== "timer") {
    return [];
  }
  return [TIMER];
}

async function headerBreadcrumbs(
  user: { readonly id: UserId },
  path: readonly string[],
  query: SearchParameters = {},
): Promise<HeaderTrail> {
  const [section = "", id] = path;
  if (section === "timer") {
    return { breadcrumbs: [HOME, TIMER] };
  }
  if (section === GRIMOIRES_SEGMENT && id !== undefined && path.length === 2) {
    return await grimoireTrail(user.id, id, query);
  }
  const breadcrumbs =
    id === undefined ? SECTION_TRAILS.get(section) : undefined;
  return { breadcrumbs: breadcrumbs ?? [] };
}

function passageSettings(
  { id: grimoireId, sharing }: Grimoire,
  section: Extract<GrimoireSection, { readonly passage: Passage }>,
): Settings | undefined {
  const { passage } = section;
  switch (section.kind) {
    case "essay":
      return {
        essay: { grimoireId, essayId: passage.id },
        title: passage.name,
        wordGoal: section.essay.wordGoal,
      };
    case "zotero": {
      if (sharing.kind === "joined") {
        return undefined;
      }
      // Leaves out the references, which the header would send to the browser.
      const { collectionName, checkable } = section.zotero;
      return { grimoireId, zotero: { passage, collectionName, checkable } };
    }
    case "list":
      return {
        grimoireId,
        passage,
        grimoires: section.moveGrimoires,
        count: section.contents.length,
      };
    default:
      return section satisfies never;
  }
}

function essayPageHeading(
  essay: Extract<GrimoireSection, { readonly kind: "essay" }>["essay"],
  target: ParagraphTarget | undefined,
  isExporting: boolean,
): string | undefined {
  if (isExporting) {
    return ESSAY_COPY.export;
  }
  // The page shows the essay's outline when the paragraph is gone.
  if (target === undefined || paragraphEditor(essay, target) === undefined) {
    return undefined;
  }
  return ESSAY_COPY.paragraphHeading;
}

async function grimoireTrail(
  user: UserId,
  id: string,
  query: SearchParameters,
): Promise<HeaderTrail> {
  const destination = grimoireDestination(query);
  const page = await readGrimoirePage(user, id, destination.view);
  if (page === undefined) {
    return { breadcrumbs: [] };
  }
  return {
    breadcrumbs: grimoireBreadcrumbs(page, destination),
    grimoireId: page.grimoire.id,
    hasEssayPanel: page.section.kind === "essay",
  };
}

function grimoireBreadcrumbs(
  { grimoire, section }: GrimoirePage,
  { target, exporting }: GrimoireDestination,
): readonly HeaderBreadcrumb[] {
  if (section.kind === "overview" || section.kind === "missing") {
    return [HOME, GRIMOIRES, { label: grimoire.name, overview: grimoire }];
  }
  const trail = [
    HOME,
    GRIMOIRES,
    { label: grimoire.name, href: grimoirePath(grimoire.id) },
  ];
  if (section.kind === "members") {
    return [...trail, { label: GRIMOIRE_MEMBERS_COPY.heading }];
  }
  const { passage } = section;
  const inside =
    section.kind === "essay"
      ? essayPageHeading(section.essay, target, exporting)
      : undefined;
  if (inside !== undefined) {
    return [
      ...trail,
      { label: passage.name, href: grimoirePath(grimoire.id, passage.id) },
      { label: inside },
    ];
  }
  const settings = passageSettings(grimoire, section);
  if (settings === undefined) {
    return [...trail, { label: passage.name }];
  }
  return [
    ...trail,
    { label: passage.name, passage: { id: passage.id, settings } },
  ];
}

export type { HeaderTrail };
export { headerBreadcrumbs, publicBreadcrumbs };
