"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";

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
      data-snooze={true}
      label={t("inbox.snoozeTask", { text })}
      title={t("inbox.snooze")}
      onClick={onSnooze}
    >
      <Icon name="snooze" size="heading" />
    </Button>
  );
}

export { SnoozeButton };
