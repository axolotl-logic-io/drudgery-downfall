import type { Route } from "next";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ParagraphTarget } from "@/domain/features/essays/paragraph.ts";
import { FIGHT_MODE } from "@/domain/features/fights/fight-mode.ts";
import { MONSTER_ID } from "@/domain/features/fights/monsters.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import { type GoalId, USER_ID, type UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { paragraphEditor } from "@/server/features/essays/essay-view-reads.ts";
import {
  type GoalPage,
  type GoalSection,
  readGoalPage,
} from "@/server/features/goals/goal-page-reads.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readTimerOwnerName } from "@/server/features/timer/current-timer-reads.ts";
import { FIGHT_PATH, GOALS_PATH, GOALS_SEGMENT, HOME_PATH } from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { fightModePath } from "@/shared/features/skirmishes/skirmish-path.ts";
import {
  type GoalDestination,
  goalDestination,
  movedAddress,
  type SearchParameters,
} from "@/web/features/goals/goal-destination.ts";
import { passageName } from "@/web/features/passages/item-words.ts";
import type {
  EssaySettings,
  MoveDestination,
} from "@/web/features/passages/passage-settings-contract.ts";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";

/** `/goals/GOAL_ID/PART` */
const GOAL_PART_DEPTH = 3;

interface HeaderBreadcrumb extends Breadcrumb {
  readonly overview?: Goal;
  readonly passage?: {
    readonly id: PassageId;
    readonly settings: EssaySettings;
  };
}

interface HeaderTrail {
  readonly breadcrumbs: readonly HeaderBreadcrumb[];
  readonly goalId?: GoalId;
  /** The page has a side panel of its own, which has the timer too. */
  readonly hasOwnPanel?: boolean;
}

interface SiteBreadcrumbs {
  readonly home: Breadcrumb & { readonly href: Route };
  readonly goals: Breadcrumb & { readonly href: Route };
  readonly fight: Breadcrumb & { readonly href: Route };
  readonly credits: Breadcrumb;
}

function siteBreadcrumbs(t: Translate): SiteBreadcrumbs {
  return {
    home: { label: t("home.heading"), href: HOME_PATH },
    goals: { label: t("goalsPage.name"), href: GOALS_PATH },
    fight: { label: t("fights.heading"), href: FIGHT_PATH },
    credits: { label: t("credits.heading") },
  };
}

async function sharedTimerLabel(t: Translate, account: UserId): Promise<string> {
  let name: string | undefined;
  try {
    name = await readTimerOwnerName(account);
  } catch (error) {
    unstable_rethrow(error);
    // The read logs its own failure, and the header can do without the name.
  }
  return name === undefined ? t("timer.sharedTitle") : t("timer.titleOf", { name });
}

/** Names the timer at an address that starts with `/timer`. */
async function timerBreadcrumb(
  t: Translate,
  [, page, id, ...rest]: readonly string[],
  viewer?: UserId,
): Promise<Breadcrumb> {
  if (page === undefined) {
    return { label: t("timer.ownTitle") };
  }
  const account = USER_ID.safeParse(id).data;
  if (page !== "user" || account === undefined || rest.length > 0) {
    return { label: t("timer.heading") };
  }
  return {
    label: account === viewer ? t("timer.ownTitle") : await sharedTimerLabel(t, account),
  };
}

async function publicBreadcrumbs(
  t: Translate,
  path: readonly string[],
): Promise<readonly HeaderBreadcrumb[]> {
  const { fight, credits } = siteBreadcrumbs(t);
  if (path.length === 1 && path[0] === "credits") {
    return [credits];
  }
  if (path[0] === "s") {
    return [{ label: fight.label }];
  }
  return path[0] === "timer" ? [await timerBreadcrumb(t, path)] : [];
}

function sectionBreadcrumbs(t: Translate, section: string): readonly HeaderBreadcrumb[] {
  const { home, goals, fight, credits } = siteBreadcrumbs(t);
  switch (section) {
    case GOALS_SEGMENT:
      return [home, { label: goals.label }];
    case "monitor":
      return [{ label: t("monitor.heading") }];
    case "fight":
    case "s":
      return [home, { label: fight.label }];
    case "store":
      return [{ label: t("store.heading") }];
    case "settings":
      return [{ label: t("settings.heading") }];
    case "credits":
      return [credits];
    default:
      return [];
  }
}

/** Whether the page at `/fight` or `/s/CODE` shows the fight that the user is in. */
async function isOwnFight(
  user: UserId,
  [section, code, ...rest]: readonly string[],
): Promise<boolean> {
  const isFight = code === undefined ? section === "fight" : section === "s" && rest.length === 0;
  if (!isFight) {
    return false;
  }
  const { skirmish } = await readActivityNow(user);
  return skirmish?.isFighting === true && (code === undefined || code === skirmish.code);
}

async function headerBreadcrumbs(
  user: Pick<User, "id">,
  path: readonly string[],
  query: SearchParameters = {},
): Promise<HeaderTrail> {
  const [section = "", id, part] = path;
  if (section === GOALS_SEGMENT && id !== undefined && path.length <= GOAL_PART_DEPTH) {
    return await goalTrail(user.id, id, part, query);
  }
  const t = await getTranslations();
  const [, , monster] = path;
  const mode = FIGHT_MODE.safeParse(id).data;
  if (section === "fight" && mode !== undefined && path.length <= 3) {
    const { home, fight } = siteBreadcrumbs(t);
    const label = t(`fights.modes.${mode}.name`);
    if (monster === undefined) {
      return { breadcrumbs: [home, fight, { label, isWide: mode === "correspondence" }] };
    }
    if (MONSTER_ID.safeParse(monster).success) {
      const start = { label: t("skirmish.startHeading") };
      return { breadcrumbs: [home, fight, { label, href: fightModePath(mode) }, start] };
    }
  }
  if (section === "timer") {
    const { home } = siteBreadcrumbs(t);
    const timer = await timerBreadcrumb(t, path, user.id);
    return { breadcrumbs: [home, { ...timer, isWide: true }] };
  }
  // Every page below /s is a fight. Elsewhere, an unknown page has no trail.
  if (id !== undefined && section !== "s") {
    return { breadcrumbs: [] };
  }
  return {
    breadcrumbs: sectionBreadcrumbs(t, section),
    hasOwnPanel: await isOwnFight(user.id, path),
  };
}

function moveDestinations(moveGoals: readonly MoveGoal[], goalId: GoalId): MoveDestination[] {
  // Leaves out the goals' collections, which the header would send to the browser.
  return moveGoals.flatMap(({ id, name, sharing }) =>
    id === goalId ? [] : [{ id, name, sharing }],
  );
}

function essaySettings(
  { id: goalId, name: goalName }: Goal,
  { passage, essay, moveGoals }: Extract<GoalSection, { readonly kind: "essay" }>,
): EssaySettings {
  return {
    essay: { goalId, essayId: passage.id },
    title: passage.name ?? "",
    wordGoal: essay.wordGoal,
    workDays: essay.workDays,
    goalName,
    destinations: moveDestinations(moveGoals, goalId),
  };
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
    hasOwnPanel: kind === "essay",
  };
}

async function goalBreadcrumbs(
  { goal, section }: GoalPage,
  { target, exporting }: GoalDestination,
): Promise<readonly HeaderBreadcrumb[]> {
  const t = await getTranslations();
  const { home, goals } = siteBreadcrumbs(t);
  if (section.kind === "contents" || section.kind === "collection" || section.kind === "missing") {
    return [home, goals, { label: goal.name, overview: goal }];
  }
  const trail = [home, goals, { label: goal.name, href: goalPath(goal.id) }];
  if (section.kind === "members") {
    return [...trail, { label: t("goalMembers.heading") }];
  }
  if (section.kind === "history") {
    return [...trail, { label: t("goalHistory.title") }];
  }
  if (section.kind === "item") {
    return [...trail, { label: section.item.text }];
  }
  const { passage } = section;
  const label = passageName(t, passage);
  const inside = essayPageHeading(t, section.essay, target, exporting);
  if (inside !== undefined) {
    return [...trail, { label, href: goalPath(goal.id, passage.id) }, { label: inside }];
  }
  const settings = essaySettings(goal, section);
  return [...trail, { label, passage: { id: passage.id, settings } }];
}

export type { HeaderTrail };
export { headerBreadcrumbs, publicBreadcrumbs };
