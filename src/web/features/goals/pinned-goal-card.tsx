"use client";

import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { GoalFolio } from "@/shared/features/goals/goals-view.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { ActionsMenu, MenuCheck } from "@/web/base/actions-menu.tsx";
import { Button } from "@/web/base/button.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { GoalSeal } from "@/web/features/goals/goal-seal.tsx";
import { GoalCardTasks } from "@/web/features/passages/goal-card-tasks.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import { passageSize } from "@/web/features/passages/passage-summary.ts";
import { PinnedCard } from "@/web/features/pins/pinned-card.tsx";

function PassageChoice({
  id,
  name,
  ids,
  onSave,
}: {
  readonly id: PassageId;
  readonly name: string;
  readonly ids: readonly PassageId[];
  readonly onSave: (ids: readonly PassageId[]) => void;
}): JSX.Element {
  function toggle(shouldShow: boolean): void {
    if (shouldShow) {
      onSave([...ids, id]);
    } else {
      onSave(ids.filter((each) => each !== id));
    }
  }
  return (
    <MenuCheck checked={ids.includes(id)} onCheckedChange={toggle}>
      {name}
    </MenuCheck>
  );
}

function ShowsMenu({
  folio,
  shown,
  onSave,
}: {
  readonly folio: GoalFolio;
  readonly shown: readonly PassageSummary[];
  readonly onSave: (ids: readonly PassageId[]) => void;
}): JSX.Element {
  const t = useTranslations();
  const ids = shown.map(({ passage }) => passage.id);
  const names = shown.map(({ passage }) => passageName(t, passage)).join(", ");
  const text = names === "" ? t("goalsPage.showsNothing") : names;
  const trigger = shown.length === 1 ? text : t("goalsPage.showing", { names: text });
  return (
    <ActionsMenu
      label={t("goalsPage.shows")}
      variant="picker"
      portal={true}
      trigger={
        <Button
          variant="chip"
          size="sm"
          className="min-w-0"
          aria-label={t("goalsPage.showing", { names: text })}
        >
          <span className="truncate">{trigger}</span>
          <Icon name="chevron-down" line="glyph" />
        </Button>
      }
    >
      {folio.passages.map(({ passage }) => (
        <PassageChoice
          key={passage.id}
          id={passage.id}
          name={passageName(t, passage)}
          ids={ids}
          onSave={onSave}
        />
      ))}
    </ActionsMenu>
  );
}

function PinnedGoalCard({
  entry,
  folio,
  shown,
  onPin,
  onShow,
}: {
  readonly entry: GoalListEntry;
  readonly folio: GoalFolio | undefined;
  readonly shown: readonly PassageSummary[];
  readonly onPin: (id: GoalId, pinned: boolean) => void;
  readonly onShow: (id: GoalId, passages: readonly PassageId[]) => void;
}): JSX.Element {
  const t = useTranslations();
  const { goal, openTasks, habitCount } = entry;
  const { id } = goal;
  function save(passages: readonly PassageId[]): void {
    onShow(id, passages);
  }
  const [first] = shown;
  const hasSummary = shown.length < 2 || first?.content.kind !== "list";
  let summary = t("goalsPage.habitCount", { count: habitCount });
  if (first?.passage.type === "task") {
    summary = t("goalsPage.taskCount", { count: openTasks });
  }
  const emptyText: string | undefined =
    folio !== undefined && shown.length === 0
      ? t("goalsPage.noneShown", { menu: t("goalsPage.shows") })
      : undefined;
  const overviewHref: Route = goalPath(id);
  const open = (
    <Link
      href={overviewHref}
      aria-label={t("goalsPage.openNamed", { name: goal.name })}
      className="ms-auto inline-flex min-h-target items-center gap-1 hover:underline"
    >
      {t("goalsPage.open")}
      <Icon name="chevron-right" line="glyph" />
    </Link>
  );
  return (
    <PinnedCard
      id={id}
      name={goal.name}
      href={overviewHref}
      as="h3"
      leading={<GoalSeal goal={goal} />}
      details={folio !== undefined && <ShowsMenu folio={folio} shown={shown} onSave={save} />}
      place="goal-card"
      onPin={onPin}
    >
      <div className="grid min-w-0 flex-1 grid-cols-1 content-start @folio:grid-cols-2">
        {shown.map((shownPassage) => {
          const { passage, href, content } = shownPassage;
          const columns = mergeClasses("min-w-0", shown.length === 1 && "col-span-full");
          switch (content.kind) {
            case "essay":
            case "zotero":
              return (
                <div key={passage.id} className={mergeClasses(columns, "px-3 py-2 text-sm")}>
                  <Link
                    href={href}
                    className="inline-flex min-h-target items-center font-heading hover:underline"
                  >
                    {passageName(t, passage)}
                  </Link>
                  {t("goalsPage.separator")}
                  {passageSize(t, shownPassage)}
                </div>
              );
            case "list":
              return (
                <GoalCardTasks
                  key={passage.id}
                  label={t("goalsPage.collectionIn", {
                    collection: passageName(t, passage),
                    goal: goal.name,
                  })}
                  goalId={goal.id}
                  passage={passage}
                  contents={content.contents}
                  tallies={folio?.tallies}
                  labels={folio?.labels ?? []}
                  heading={shown.length > 1}
                  className={columns}
                />
              );
            default:
              return content satisfies never;
          }
        })}
        {emptyText !== undefined && (
          <div className="col-span-full px-3 py-2 text-sm">
            <EmptyText>{emptyText}</EmptyText>
          </div>
        )}
        <div className="col-span-full flex items-center justify-between gap-2 border-t border-line-row px-3 text-xs text-muted">
          <span>{hasSummary ? summary : null}</span>
          {open}
        </div>
      </div>
    </PinnedCard>
  );
}

export { PinnedGoalCard };
