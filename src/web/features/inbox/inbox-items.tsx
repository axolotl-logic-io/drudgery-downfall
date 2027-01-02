"use client";

import { useTranslations } from "next-intl";
import {
  type JSX,
  type MouseEvent,
  type ReactNode,
  useLayoutEffect,
  useOptimistic,
  useState,
} from "react";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import type { ItemId } from "@/domain/features/home/home-items.ts";
import type { InboxChange, InboxItem, SnoozeChange } from "@/domain/features/inbox/inbox-item.ts";
import { awakeItems, inKeptOrder, withInboxChange } from "@/rules/features/inbox/inbox.ts";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { InboxContext, mainControl, useInboxItems } from "@/web/features/inbox/inbox-context.ts";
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
  // A habit's row stays where it is after someone counts a time, until they leave the page.
  const [order, setOrder] = useState<readonly ItemId[] | undefined>();
  useLayoutEffect(
    () => (): void => {
      setOrder(undefined);
    },
    [],
  );
  const [shown, show] = useOptimistic(
    order === undefined ? items : inKeptOrder(items, order),
    withInboxChange,
  );
  const { start } = useAction(t("inbox.failed"));

  function showChange(change: InboxChange): void {
    if (change.kind === "mark") {
      setOrder((kept) => kept ?? items.map(({ id }) => id));
    }
    show(change);
  }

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

/** A button that counts the snoozed items, if there are any, and brings them back. */
function UnsnoozeButton(): JSX.Element | null {
  const t = useTranslations();
  const { items, unsnoozeAll } = useInboxItems();
  const focusNext = useNextFocus();
  const count = items.length - awakeItems(items).length;
  function unsnooze({ currentTarget }: MouseEvent<HTMLButtonElement>): void {
    const card = currentTarget.closest("section");
    focusNext(() => mainControl(card));
    unsnoozeAll();
  }
  if (count === 0) {
    return null;
  }
  return (
    <Button variant="link" size="sm" className="px-0" onClick={unsnooze}>
      <Icon name="unsnooze" size="choice" className="max-small-phone:hidden" />
      {t("inbox.unsnoozeItems", { count })}
    </Button>
  );
}

export { InboxItems, UnsnoozeButton };
