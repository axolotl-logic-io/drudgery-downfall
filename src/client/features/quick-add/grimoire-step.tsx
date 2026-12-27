"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import { Button } from "@/client/base/button.tsx";
import { DialogChoice, DialogStepFoot } from "@/client/base/dialog-steps.tsx";
import { Icon } from "@/client/base/icon.tsx";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { QuickAddGrimoire } from "@/domain/features/quick-add/quick-add.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";

function sharingHint(
  t: Translate,
  sharing: GrimoireSharing,
): string | undefined {
  switch (sharing.kind) {
    case "shared":
      return t("grimoireSharing.marks.shared");
    case "joined":
      return t("grimoireSharing.marks.joined", { owner: sharing.owner });
    default:
      return undefined;
  }
}

function GrimoireStep({
  grimoires,
  chosen,
  text,
  onChoose,
}: {
  readonly grimoires: readonly QuickAddGrimoire[];
  readonly chosen: GrimoireId | undefined;
  readonly text: string;
  readonly onChoose: (grimoireId: GrimoireId) => void;
}): JSX.Element {
  const t = useTranslations();
  const groupId = useId();
  return (
    <>
      <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-medium">
          <span className="line-clamp-2 wrap-anywhere">
            {t("quickAdd.grimoireLegend", { text })}
          </span>
        </legend>
        {grimoires.map(({ id, name, sharing }) => (
          <DialogChoice
            key={id}
            group={groupId}
            value={id}
            checked={id === chosen}
            icon="book-open"
            name={name}
            hint={sharingHint(t, sharing)}
            onChoose={onChoose}
          />
        ))}
      </fieldset>
      <DialogStepFoot>
        <Button type="submit">
          {t("quickAdd.toPassage")}
          <Icon name="chevron-right" />
        </Button>
      </DialogStepFoot>
    </>
  );
}

export { GrimoireStep };
