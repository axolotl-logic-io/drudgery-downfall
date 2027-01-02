"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { MenuAction } from "@/web/base/actions-menu.tsx";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";

/** Snoozes an item from its row, where the row is wide enough for a button. */
function SnoozeButton({
  text,
  onSnooze,
}: {
  /** What the item is called. */
  readonly text: string;
  readonly onSnooze: () => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <Button
      variant="icon"
      size="sm"
      className="@max-home-week:hidden"
      label={t("inbox.snoozeTask", { text })}
      title={t("inbox.snooze")}
      onClick={onSnooze}
    >
      <Icon name="snooze" size="heading" />
    </Button>
  );
}

/** The same choice in the item's menu, where the row has no room for the button. */
function SnoozeAction({ onSnooze }: { readonly onSnooze: () => void }): JSX.Element {
  const t = useTranslations();
  return (
    <MenuAction className="@home-week:hidden" icon="snooze" onSelect={onSnooze}>
      {t("inbox.snooze")}
    </MenuAction>
  );
}

export { SnoozeAction, SnoozeButton };
