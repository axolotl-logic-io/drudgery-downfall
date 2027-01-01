"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/web/base/button.tsx";
import { CheckSquare } from "@/web/base/check-square.tsx";
import { Icon } from "@/web/base/icon.tsx";

/** Adds one time to a habit. It never turns off, because a habit has no limit. */
function TimeAdd({
  text,
  busy = false,
  compact = false,
  onAdd,
}: {
  readonly text: string;
  readonly busy?: boolean;
  readonly compact?: boolean;
  readonly onAdd: () => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <Button
      variant="cell"
      aria-label={t("schedule.addTime", { text })}
      busy={busy}
      className="group/task grid size-target shrink-0 place-items-center aria-disabled:opacity-50"
      onClick={onAdd}
    >
      <CheckSquare mark="pending" compact={compact}>
        <Icon name="plus" tone="primary" />
      </CheckSquare>
    </Button>
  );
}

export { TimeAdd };
