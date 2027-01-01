"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import { awakeItems, withInboxChange } from "@/rules/features/inbox/inbox.ts";
import { isHabitDue } from "@/rules/features/schedules/schedule.ts";
import { NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Card } from "@/web/base/card.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { SectionLabel } from "@/web/base/section-label.tsx";
import { TaskCheck } from "@/web/base/task-check.tsx";
import { TextLink } from "@/web/base/typography.tsx";
import { GoalMarks } from "@/web/features/goals/goal-marks.tsx";
import { GoalTitle } from "@/web/features/goals/goal-title.tsx";
import { itemText } from "@/web/features/inbox/item-text.ts";
import { AimCount } from "@/web/features/schedules/aim-count.tsx";
import { HabitDay } from "@/web/features/streaks/habit-day.tsx";

// The mockup's own words. They move to messages/en.json if the design is approved.
const WORDS = {
  suggested: "Suggested",
  nothingLeft: "Nothing left to do for now.",
  showHidden: "Show retired and postponed",
  hideHidden: "Hide retired and postponed",
};

const HASH_START = 2_166_136_261;
const HASH_STEP = 16_777_619;

interface GoalCardsProps {
  readonly entries: readonly GoalListEntry[];
  /** Everything that the Menu could show, from every goal. */
  readonly items: readonly InboxItem[];
  /** The date that the suggestions are for, such as "2026-12-19". */
  readonly day: string;
}

/** A number that looks random, and is always the same for the same text. */
function hashOf(text: string): number {
  let hash = HASH_START;
  for (const character of text) {
    hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), HASH_STEP);
    hash ^= hash >>> 15;
  }
  return hash >>> 0;
}

/** An item as it was this morning, before anyone worked on it. */
function atStartOfDay(item: InboxItem): InboxItem {
  if (item.kind !== "habit") {
    return item;
  }
  const { timesInPeriod, timesToday } = item.habit;
  return {
    ...item,
    habit: { ...item.habit, timesToday: 0, timesInPeriod: timesInPeriod - timesToday },
  };
}

/** Whether the Menu asked for an item this morning. */
function wasForToday(item: InboxItem): boolean {
  const start = atStartOfDay(item);
  return start.kind !== "habit" || isHabitDue(start.habit, start.today);
}

function hadUnmetAim(item: InboxItem): boolean {
  const start = atStartOfDay(item);
  return start.kind === "habit" && start.habit.timesInPeriod < start.habit.aimTimes;
}

/**
 * One of the items that the Menu asks for today. Without one, it comes from the
 * habits that haven't reached their aim. Snoozed items stay out. The choice
 * depends only on the date, so it lasts all day, also once the item is done.
 */
function suggestedItem(items: readonly InboxItem[], day: string): InboxItem | undefined {
  const awake = awakeItems(items);
  const forToday = awake.filter(wasForToday);
  const choices = forToday.length > 0 ? forToday : awake.filter(hadUnmetAim);
  return choices
    .map((item) => ({ item, place: hashOf(`${day} ${item.id}`) }))
    .toSorted((one, other) => one.place - other.place)[0]?.item;
}

function ItemControl({
  item,
  done,
  onDone,
  onChange,
}: {
  readonly item: InboxItem;
  readonly done: boolean;
  readonly onDone: () => void;
  readonly onChange: (item: InboxItem | undefined) => void;
}): JSX.Element {
  const t = useTranslations();
  switch (item.kind) {
    case "habit":
      return (
        <span className="grid size-target shrink-0">
          <HabitDay
            asksFirst={true}
            date={item.today}
            onMark={(added): void => {
              const change = { kind: "mark", id: item.id, date: item.today, done: added } as const;
              onChange(withInboxChange([item], change)[0]);
            }}
            record={item}
            today={item.today}
          />
        </span>
      );
    case "task":
      return (
        <TaskCheck
          checked={done}
          label={t("passages.toggle", { text: item.task.text, checkedOff: String(done) })}
          onChange={onDone}
        />
      );
    case "essay":
      return (
        <span className="grid size-target shrink-0 place-items-center">
          <Icon name="list-essay" tone="primary" size="choice" />
        </span>
      );
    default:
      return item satisfies never;
  }
}

function SuggestedItem({ initialItem }: { readonly initialItem: InboxItem }): JSX.Element {
  const t = useTranslations();
  const [item, setItem] = useState<InboxItem>(initialItem);
  const [done, setDone] = useState<boolean>(false);
  return (
    <div className="-ms-2 flex min-w-0 items-center gap-1">
      <ItemControl
        item={item}
        done={done}
        onDone={(): void => {
          setDone((was) => !was);
        }}
        onChange={(changed): void => {
          setItem((current) => changed ?? current);
        }}
      />
      <span className="flex min-w-0 flex-col items-start">
        <TextLink
          href={goalPath(item.goal.id, item.id)}
          quiet={true}
          className="inline-flex min-h-6 min-w-6 items-center wrap-anywhere data-[completed=true]:text-muted data-[completed=true]:line-through"
          data-completed={done}
        >
          {itemText(t, item)}
        </TextLink>
        {item.kind === "habit" && <AimCount habit={item.habit} />}
      </span>
    </div>
  );
}

function GoalCard({
  entry: { goal },
  items,
  day,
}: Pick<GoalCardsProps, "items" | "day"> & {
  readonly entry: GoalListEntry;
}): JSX.Element {
  const suggested = suggestedItem(items, day);
  const isActive = goal.status === "active";
  return (
    <Card as="div" tone={isActive ? "plain" : "muted"} className="flex h-full flex-col gap-3 p-4">
      <h2 className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <GoalTitle goal={goal} />
        <GoalMarks goal={goal} />
      </h2>
      {isActive && (
        <div className="flex min-h-12 items-center">
          {suggested === undefined ? (
            <p className="text-sm text-muted">{WORDS.nothingLeft}</p>
          ) : (
            <div className="min-w-0">
              <SectionLabel>{WORDS.suggested}</SectionLabel>
              <SuggestedItem key={suggested.id} initialItem={suggested} />
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/** A mockup of the Goals page: a card for each goal, with one thing to do. */
function GoalCards({ entries, items, day }: GoalCardsProps): JSX.Element {
  const t = useTranslations();
  const [showHidden, setShowHidden] = useState<boolean>(false);
  const active = entries.filter(({ goal }) => goal.status === "active");
  const others = entries.filter(({ goal }) => goal.status !== "active");
  const shown = showHidden ? [...active, ...others] : active;
  return (
    <PageWorkspace gap={6}>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((entry) => (
          <li key={entry.goal.id} className="min-w-0">
            <GoalCard
              entry={entry}
              items={items.filter(({ goal }) => goal.id === entry.goal.id)}
              day={day}
            />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={NEW_GOAL_PATH}
          {...buttonAppearance({ variant: "secondary", size: "sm", className: "shrink-0" })}
        >
          <Icon name="plus" />
          {t("newGoal.open")}
        </Link>
        {others.length > 0 && (
          <Button
            variant="link"
            size="sm"
            aria-expanded={showHidden}
            onClick={(): void => {
              setShowHidden((was) => !was);
            }}
          >
            {showHidden ? WORDS.hideHidden : WORDS.showHidden}
          </Button>
        )}
      </div>
    </PageWorkspace>
  );
}

export { GoalCards };
