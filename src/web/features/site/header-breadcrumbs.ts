import type { Route } from "next";
import { getTranslations } from "next-intl/server";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import { FIGHT_MODE } from "@/domain/features/fights/fight-mode.ts";
import { MONSTER_ID } from "@/domain/features/fights/monsters.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { paragraphEditor } from "@/server/features/essays/essay-view-reads.ts";
import {
  type GrimoirePage,
  type GrimoireSection,
  readGrimoirePage,
} from "@/server/features/grimoires/grimoire-page-reads.ts";
import {
  BADLANDS_PATH,
  GRIMOIRES_PATH,
  GRIMOIRES_SEGMENT,
  HOME_PATH,
} from "@/shared/constants/routes.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";
import { fightModePath } from "@/shared/features/skirmishes/skirmish-path.ts";
import {
  type GrimoireDestination,
  grimoireDestination,
  type SearchParameters,
} from "@/web/features/grimoires/grimoire-destination.ts";
import type { Settings } from "@/web/features/passages/passage-settings-contract.ts";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";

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

// These sections have pages below them that share one trail.
const SHARED_TRAIL_SECTIONS: ReadonlySet<string> = new Set(["timer", "s"]);

interface SiteBreadcrumbs {
  readonly home: Breadcrumb & { readonly href: Route };
  readonly grimoires: Breadcrumb & { readonly href: Route };
  readonly badlands: Breadcrumb & { readonly href: Route };
  readonly skirmish: Breadcrumb;
  readonly timer: Breadcrumb;
  readonly credits: Breadcrumb;
}

function siteBreadcrumbs(t: Translate): SiteBreadcrumbs {
  return {
    home: { label: t("home.heading"), href: HOME_PATH },
    grimoires: { label: t("grimoiresPage.name"), href: GRIMOIRES_PATH },
    badlands: { label: t("fights.badlands"), href: BADLANDS_PATH },
    skirmish: { label: t("skirmish.heading") },
    timer: { label: t("timer.heading") },
    credits: { label: t("credits.heading") },
  };
}

function publicBreadcrumbs(t: Translate, path: readonly string[]): readonly HeaderBreadcrumb[] {
  const { skirmish, timer, credits } = siteBreadcrumbs(t);
  if (path.length === 1 && path[0] === "credits") {
    return [credits];
  }
  if (path[0] === "s") {
    return [skirmish];
  }
  return path[0] === "timer" ? [timer] : [];
}

function sectionBreadcrumbs(
  t: Translate,
  section: string,
  isPrioritizeOn: boolean,
): readonly HeaderBreadcrumb[] {
  const { home, grimoires, badlands, skirmish, timer, credits } = siteBreadcrumbs(t);
  switch (section) {
    case GRIMOIRES_SEGMENT:
      return [home, { label: grimoires.label }];
    case "timer":
      return [home, timer];
    case "badlands":
      return [home, { label: badlands.label }];
    case "s":
      return [home, badlands, skirmish];
    case "store":
      return [home, { label: t("store.heading") }];
    case "priorities":
      return isPrioritizeOn ? [home, { label: t("priorities.heading") }] : [];
    case "settings":
      return [{ label: t("settings.heading") }];
    case "credits":
      return [credits];
    default:
      return [];
  }
}

async function headerBreadcrumbs(
  user: Pick<User, "id" | "isPrioritizeOn">,
  path: readonly string[],
  query: SearchParameters = {},
): Promise<HeaderTrail> {
  const [section = "", id] = path;
  if (section === GRIMOIRES_SEGMENT && id !== undefined && path.length === 2) {
    return await grimoireTrail(user.id, id, query);
  }
  const t = await getTranslations();
  const [, , monster] = path;
  const mode = FIGHT_MODE.safeParse(id).data;
  if (section === "badlands" && mode !== undefined && path.length <= 3) {
    const { home, badlands } = siteBreadcrumbs(t);
    const label = t(`fights.modes.${mode}.name`);
    if (monster === undefined) {
      return { breadcrumbs: [home, badlands, { label }] };
    }
    if (MONSTER_ID.safeParse(monster).success) {
      const start = { label: t("skirmish.startHeading") };
      return { breadcrumbs: [home, badlands, { label, href: fightModePath(mode) }, start] };
    }
  }
  // Elsewhere, an unknown page has no trail.
  if (id !== undefined && !SHARED_TRAIL_SECTIONS.has(section)) {
    return { breadcrumbs: [] };
  }
  return { breadcrumbs: sectionBreadcrumbs(t, section, user.isPrioritizeOn) };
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
  t: Translate,
  essay: Extract<GrimoireSection, { readonly kind: "essay" }>["essay"],
  target: ParagraphTarget | undefined,
  isExporting: boolean,
): string | undefined {
  if (isExporting) {
    return t("essay.export");
  }
  // The page shows the essay's outline when the paragraph is gone.
  if (target === undefined || paragraphEditor(essay, target) === undefined) {
    return undefined;
  }
  return t("essay.paragraphHeading");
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
    breadcrumbs: grimoireBreadcrumbs(await getTranslations(), page, destination),
    grimoireId: page.grimoire.id,
    hasEssayPanel: page.section.kind === "essay",
  };
}

function grimoireBreadcrumbs(
  t: Translate,
  { grimoire, section }: GrimoirePage,
  { target, exporting }: GrimoireDestination,
): readonly HeaderBreadcrumb[] {
  const { home, grimoires } = siteBreadcrumbs(t);
  if (section.kind === "overview" || section.kind === "missing") {
    return [home, grimoires, { label: grimoire.name, overview: grimoire }];
  }
  const trail = [home, grimoires, { label: grimoire.name, href: grimoirePath(grimoire.id) }];
  if (section.kind === "members") {
    return [...trail, { label: t("grimoireMembers.heading") }];
  }
  const { passage } = section;
  const inside =
    section.kind === "essay" ? essayPageHeading(t, section.essay, target, exporting) : undefined;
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
  return [...trail, { label: passage.name, passage: { id: passage.id, settings } }];
}

export type { HeaderTrail };
export { headerBreadcrumbs, publicBreadcrumbs };
