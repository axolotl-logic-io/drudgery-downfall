"use client";

import { type JSX, useState } from "react";
import { SelectField } from "@/components/base/field.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";
import type { ListPassageSettings } from "@/components/features/passages/passage-settings-contract.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";

function PassageMoveField({
  questId,
  list,
  quests,
  count,
}: ListPassageSettings): JSX.Element | null {
  const [chosenGrimoire, setChosenGrimoire] = useState<string | undefined>(
    undefined,
  );
  const destination = chosenGrimoire ?? questId;
  const source = quests.find(({ id }) => id === questId);
  if (source === undefined) {
    return null;
  }
  const target = quests.find(({ id }) => id === destination);
  return (
    <>
      <SelectField
        label={PASSAGES_COPY.fields.quest}
        name="destination"
        value={destination}
        onValueChange={setChosenGrimoire}
        options={quests.map((quest) =>
          grimoireOption(quest, !quest.active && quest.id !== questId),
        )}
      />
      {target !== undefined && target.id !== source.id && (
        <Notice>
          {PASSAGES_COPY.passageLeaves(
            list.name,
            source.name,
            target.name,
            count,
          )}
        </Notice>
      )}
    </>
  );
}

export { PassageMoveField };
