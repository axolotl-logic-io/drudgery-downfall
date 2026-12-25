"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { SelectField } from "@/components/base/field.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";
import type { ListPassageSettings } from "@/components/features/passages/passage-settings-contract.ts";
import { itemWords } from "@/util/features/passages/item-words.ts";

function PassageMoveField({
  grimoireId,
  passage,
  grimoires,
  count,
}: ListPassageSettings): JSX.Element | null {
  const t = useTranslations();
  const [chosenGrimoire, setChosenGrimoire] = useState<string | undefined>(
    undefined,
  );
  const destination = chosenGrimoire ?? grimoireId;
  const source = grimoires.find(({ id }) => id === grimoireId);
  if (source === undefined) {
    return null;
  }
  const target = grimoires.find(({ id }) => id === destination);
  return (
    <>
      <SelectField
        label={t("passages.fields.grimoire")}
        name="destination"
        value={destination}
        onValueChange={setChosenGrimoire}
        options={grimoires.map((grimoire) =>
          grimoireOption(
            t,
            grimoire,
            !grimoire.active && grimoire.id !== grimoireId,
          ),
        )}
      />
      {target !== undefined && target.id !== source.id && (
        <Notice>
          {count === 0
            ? t("passages.emptyPassageLeaves", {
                name: passage.name,
                from: source.name,
                to: target.name,
              })
            : t(`${itemWords(passage.type)}.passageLeaves`, {
                name: passage.name,
                count,
                from: source.name,
                to: target.name,
              })}
        </Notice>
      )}
    </>
  );
}

export { PassageMoveField };
