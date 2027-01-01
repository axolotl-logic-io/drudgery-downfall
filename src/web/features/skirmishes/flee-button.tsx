"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { Button } from "@/web/base/button.tsx";
import { ConfirmDialog } from "@/web/base/confirm-dialog.tsx";
import { endsForOthers } from "@/web/features/skirmishes/use-skirmish-flee.ts";

/** Asks a host who would end the fight for others first. */
function FleeButton({
  skirmish,
  busy,
  onFlee,
  attached = false,
}: {
  readonly skirmish: Pick<SkirmishInProgress, "monster" | "isHost" | "fighterCount">;
  readonly busy: boolean;
  readonly onFlee: () => void;
  readonly attached?: boolean;
}): JSX.Element {
  const t = useTranslations();
  const { monster, fighterCount } = skirmish;
  const look = { attached, busy, variant: "secondary" } as const;
  if (!endsForOthers(skirmish)) {
    return (
      <Button {...look} onClick={onFlee}>
        {t("fights.flee")}
      </Button>
    );
  }
  return (
    <ConfirmDialog
      trigger={<Button {...look}>{t("fights.flee")}</Button>}
      title={t("skirmish.hostFlee.title")}
      description={t("skirmish.hostFlee.description", {
        count: fighterCount,
        monster: monster.name,
      })}
      confirmLabel={t("skirmish.hostFlee.confirm")}
      cancelLabel={t("skirmish.hostFlee.cancel")}
      onConfirm={onFlee}
      focusHandledOnConfirm={true}
      tone="danger"
      hasBin={false}
    />
  );
}

export { FleeButton };
