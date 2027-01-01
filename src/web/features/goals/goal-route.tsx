import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import type { GoalView } from "@/domain/features/goals/goal-view.ts";
import { ZOTERO_OUTCOME } from "@/domain/features/zotero/zotero-setup.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import type { EssayContent } from "@/server/features/essays/essay-content-reads.ts";
import {
  essayExport,
  essayOutline,
  essayTools,
  paragraphEditor,
} from "@/server/features/essays/essay-view-reads.ts";
import {
  type GoalPage as GoalPageRead,
  readGoalPage,
} from "@/server/features/goals/goal-page-reads.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { readZoteroSetup } from "@/server/features/zotero/zotero-connection-reads.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import {
  type GoalDestination,
  goalDestination,
  movedAddress,
  type SearchParameters,
} from "@/web/features/goals/goal-destination.ts";
import {
  type EssayShown,
  GoalPage,
  type GoalPageSection,
} from "@/web/features/goals/goal-page.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";

const OVERVIEW: GoalView = { section: "overview", citing: false };

interface GoalAddress {
  readonly goalId: string;
  /** What the address opens inside the goal: a part, an item, its history, or the members. */
  readonly part?: string;
  readonly query: SearchParameters;
}

/** The page at the address, unless what it shows has another address now. */
async function readAddress(
  user: UserId,
  { goalId, part, query }: GoalAddress,
): Promise<{ readonly page: GoalPageRead; readonly destination: GoalDestination } | undefined> {
  const moved = part === undefined ? movedAddress(goalId, query) : undefined;
  if (moved !== undefined) {
    return redirect(moved);
  }
  const destination = goalDestination(part, query);
  if (destination === undefined) {
    return undefined;
  }
  const { view } = destination;
  let page = await readGoalPage(user, goalId, view);
  if (page?.section.kind === "collection") {
    return redirect(goalPath(page.goal.id));
  }
  if (page?.section.kind === "missing") {
    const { movedTo } = page.section;
    if (movedTo !== null) {
      return redirect(goalPath(movedTo, view.section));
    }
    page = await readGoalPage(user, goalId, OVERVIEW);
  }
  return page && { page, destination };
}

function essayShown(
  title: string,
  essay: EssayContent,
  { target, exporting }: GoalDestination,
): EssayShown {
  if (exporting) {
    return { kind: "export", essay: essayExport(title, essay) };
  }
  if (target === undefined) {
    return { kind: "outline", outline: essayOutline(essay) };
  }
  const view = paragraphEditor(essay, target);
  return view === undefined
    ? { kind: "missing-paragraph", target, outline: essayOutline(essay) }
    : { kind: "paragraph", target, view };
}

async function loadSection(
  user: UserId,
  { goal, section }: GoalPageRead,
  destination: GoalDestination,
): Promise<GoalPageSection | undefined> {
  if (section.kind === "missing" || section.kind === "collection") {
    return undefined;
  }
  if (section.kind === "contents") {
    const isSettingUp = destination.settingUpZotero && goal.sharing.kind !== "joined";
    return { ...section, zoteroSetup: isSettingUp ? await readZoteroSetup(user) : undefined };
  }
  if (section.kind === "essay") {
    const { kind, passage, essay } = section;
    return {
      kind,
      passage,
      tools: essayTools(essay),
      notes: essay.notes,
      shown: essayShown(passage.name ?? "", essay, destination),
    };
  }
  return section;
}

function titleOf(t: Translate, page: GoalPageRead | undefined): string {
  if (page === undefined) {
    return t("problems.notFoundHeading");
  }
  const { goal, section } = page;
  if (section.kind === "members") {
    return t("goalMembers.heading");
  }
  if (section.kind === "history") {
    return t("goalHistory.title");
  }
  if (section.kind === "item") {
    return section.item.text;
  }
  return "passage" in section ? passageName(t, section.passage) : goal.name;
}

async function goalMetadata(address: GoalAddress): Promise<Metadata> {
  const { id: user } = await requireUser();
  const found = await readAddress(user, address);
  return pageMetadata((t) => titleOf(t, found?.page));
}

/** Loads the page of a goal, or of one of its parts or items: whatever the address names. */
async function goalRoute(address: GoalAddress): Promise<JSX.Element> {
  const { id: user } = await requireReviewedUser();
  const { zotero } = address.query;
  const found = await readAddress(user, address);
  const section = found && (await loadSection(user, found.page, found.destination));
  if (found === undefined || section === undefined) {
    const t = await getTranslations();
    return <PageNotFound message={t("problems.cases.not-found")} />;
  }
  return (
    <GoalPage
      viewer={user}
      goal={found.page.goal}
      section={section}
      zoteroOutcome={ZOTERO_OUTCOME.safeParse(zotero).data}
    />
  );
}

export { goalMetadata, goalRoute };
