import type { Route } from "next";
import { getTranslations } from "next-intl/server";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import { FIGHT_MODE } from "@/domain/features/fights/fight-mode.ts";
import { MONSTER_ID } from "@/domain/features/fights/monsters.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { paragraphEditor } from "@/server/features/essays/essay-view-reads.ts";
import {
  type GoalPage,
  type GoalSection,
  readGoalPage,
} from "@/server/features/goals/goal-page-reads.ts";
import {
  BADLANDS_PATH,
  GOALS_PATH,
  GOALS_SEGMENT,
  HOME_PATH,
  NEW_GOAL_SEGMENT,
} from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { fightModePath } from "@/shared/features/skirmishes/skirmish-path.ts";
import {
  type GoalDestination,
  goalDestination,
  movedAddress,
  type SearchParameters,
} from "@/web/features/goals/goal-destination.ts";
import { goalLabels } from "@/web/features/passages/goal-labels.ts";
import { passageName } from "@/web/features/passages/item-words.ts";
import type {
  MoveDestination,
  Settings,
} from "@/web/features/passages/passage-settings-contract.ts";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";

/** `/goals/GOAL_ID/PART` */
const GOAL_PART_DEPTH = 3;

interface HeaderBreadcrumb extends Breadcrumb {
  readonly overview?: Goal;
  readonly passage?: {
    readonly id: PassageId;
    readonly settings: Settings;
  };
}

interface HeaderTrail {
  readonly breadcrumbs: readonly HeaderBreadcrumb[];
  readonly goalId?: GoalId;
  readonly hasEssayPanel?: boolean;
}

// These sections have pages below them that share one trail.
const SHARED_TRAIL_SECTIONS: ReadonlySet<string> = new Set(["timer", "s"]);

interface SiteBreadcrumbs {
  readonly home: Breadcrumb & { readonly href: Route };
  readonly goals: Breadcrumb & { readonly href: Route };
  readonly badlands: Breadcrumb & { readonly href: Route };
  readonly skirmish: Breadcrumb;
  readonly timer: Breadcrumb;
  readonly credits: Breadcrumb;
}

function siteBreadcrumbs(t: Translate): SiteBreadcrumbs {
  return {
    home: { label: t("home.heading"), href: HOME_PATH },
    goals: { label: t("goalsPage.name"), href: GOALS_PATH },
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
  const { home, goals, badlands, skirmish, timer, credits } = siteBreadcrumbs(t);
  switch (section) {
    case GOALS_SEGMENT:
      return [home, { label: goals.label }];
    case "review":
      return [{ label: t("review.title") }];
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
  const [section = "", id, part] = path;
  if (section === GOALS_SEGMENT && id === NEW_GOAL_SEGMENT && path.length === 2) {
    const t = await getTranslations();
    const { home, goals } = siteBreadcrumbs(t);
    return { breadcrumbs: [home, goals, { label: t("newGoal.title") }] };
  }
  if (section === GOALS_SEGMENT && id !== undefined && path.length <= GOAL_PART_DEPTH) {
    return await goalTrail(user.id, id, part, query);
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

function moveDestinations(moveGoals: readonly MoveGoal[], goalId: GoalId): MoveDestination[] {
  // Leaves out the goals' collections, which the header would send to the browser.
  return moveGoals.flatMap(({ id, name, sharing }) =>
    id === goalId ? [] : [{ id, name, sharing }],
  );
}

function passageSettings(
  { id: goalId, name: goalName, sharing }: Goal,
  section: Exclude<Extract<GoalSection, { readonly passage: Passage }>, { readonly kind: "item" }>,
): Settings | undefined {
  const { passage } = section;
  switch (section.kind) {
    case "essay":
      return {
        essay: { goalId, essayId: passage.id },
        title: passage.name ?? "",
        wordGoal: section.essay.wordGoal,
        workDays: section.essay.workDays,
        goalName,
        destinations: moveDestinations(section.moveGoals, goalId),
      };
    case "zotero": {
      if (sharing.kind === "joined") {
        return undefined;
      }
      // Leaves out the references, which the header would send to the browser.
      const { collectionName, checkable, workDays } = section.zotero;
      const destinations = moveDestinations(section.moveGoals, goalId);
      return {
        goalId,
        zotero: { passage, collectionName, checkable, workDays },
        goalName,
        // A person can only add their own Zotero library to a goal that they own.
        destinations: destinations.filter((each) => each.sharing.kind !== "joined"),
      };
    }
    case "list": {
      const labels = goalLabels(section.moveGoals, goalId);
      return labels.length === 0 ? undefined : { goalId, labels };
    }
    default:
      return section satisfies never;
  }
}

function essayPageHeading(
  t: Translate,
  essay: Extract<GoalSection, { readonly kind: "essay" }>["essay"],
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

async function goalTrail(
  user: UserId,
  id: string,
  part: string | undefined,
  query: SearchParameters,
): Promise<HeaderTrail> {
  const destination = goalDestination(part, query);
  // The page sends an old address on to its new one.
  const isMoved = part === undefined && movedAddress(id, query) !== undefined;
  if (destination === undefined || isMoved) {
    return { breadcrumbs: [] };
  }
  const page = await readGoalPage(user, id, destination.view);
  if (page === undefined) {
    return { breadcrumbs: [] };
  }
  const { kind } = page.section;
  return {
    breadcrumbs: await goalBreadcrumbs(page, destination),
    goalId: page.goal.id,
    hasEssayPanel: kind === "essay",
  };
}

async function goalBreadcrumbs(
  { goal, section }: GoalPage,
  { target, exporting }: GoalDestination,
): Promise<readonly HeaderBreadcrumb[]> {
  const t = await getTranslations();
  const { home, goals } = siteBreadcrumbs(t);
  if (section.kind === "overview" || section.kind === "missing") {
    return [home, goals, { label: goal.name, overview: goal }];
  }
  const trail = [home, goals, { label: goal.name, href: goalPath(goal.id) }];
  if (section.kind === "members") {
    return [...trail, { label: t("goalMembers.heading") }];
  }
  const { passage } = section;
  const label = passageName(t, passage);
  if (section.kind === "item") {
    return [...trail, { label, href: goalPath(goal.id, passage.id) }, { label: section.item.text }];
  }
  const inside =
    section.kind === "essay" ? essayPageHeading(t, section.essay, target, exporting) : undefined;
  if (inside !== undefined) {
    return [...trail, { label, href: goalPath(goal.id, passage.id) }, { label: inside }];
  }
  const settings = passageSettings(goal, section);
  if (settings === undefined) {
    return [...trail, { label }];
  }
  return [...trail, { label, passage: { id: passage.id, settings } }];
}

export type { HeaderTrail };
export { headerBreadcrumbs, publicBreadcrumbs };
