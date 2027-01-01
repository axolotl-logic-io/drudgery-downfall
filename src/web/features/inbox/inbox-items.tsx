"use client";

import { useTranslations } from "next-intl";
import { type JSX, type MouseEvent, type ReactNode, useOptimistic } from "react";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import type { InboxItem, SnoozeChange } from "@/domain/features/inbox/inbox-item.ts";
import { awakeItems, withInboxChange } from "@/rules/features/inbox/inbox.ts";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { FIRST_CONTROL, InboxContext, useInboxItems } from "@/web/features/inbox/inbox-context.ts";
import { useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

// The Inbox's list and its card's header show the same unsaved changes.
function InboxItems({
  items,
  children,
}: {
  readonly items: readonly InboxItem[];
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const [shown, showChange] = useOptimistic(items, withInboxChange);
  const { start } = useAction(t("inbox.failed"));

  function unsnoozeAll(): void {
    const change: SnoozeChange = { kind: "unsnooze-all" };
    start(() => changeSnoozesAction(change), {
      show: () => {
        showChange(change);
      },
    });
  }

  return <InboxContext value={{ items: shown, showChange, unsnoozeAll }}>{children}</InboxContext>;
}

/** How many items are for today, and a button that brings the snoozed ones back. */
function InboxCount(): JSX.Element {
  const t = useTranslations();
  const { items, unsnoozeAll } = useInboxItems();
  const focusNext = useNextFocus();
  const awake = awakeItems(items).length;
  const count = items.length - awake;
  function unsnooze({ currentTarget }: MouseEvent<HTMLButtonElement>): void {
    const card = currentTarget.closest("section");
    focusNext(() => card?.querySelector<HTMLElement>(FIRST_CONTROL));
    unsnoozeAll();
  }
  return (
    <span className="flex flex-wrap items-center justify-end gap-x-3">
      <span>{t("inbox.forToday", { count: awake })}</span>
      <Button variant="link" size="sm" className="px-0" disabled={count === 0} onClick={unsnooze}>
        <Icon name="unsnooze" size="choice" className="max-small-phone:hidden" />
        {t("inbox.unsnoozeItems", { count })}
      </Button>
    </span>
  );
}

export { InboxCount, InboxItems };
