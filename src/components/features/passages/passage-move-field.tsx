"use client";

import { type JSX, useState } from "react";
import { SelectField } from "@/components/base/field.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";
import type { ListPassageSettings } from "@/components/features/passages/passage-settings-contract.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";

function PassageMoveField({
  grimoireId,
  passage,
  grimoires,
  count,
}: ListPassageSettings): JSX.Element | null {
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
        label={PASSAGES_COPY.fields.grimoire}
        name="destination"
        value={destination}
        onValueChange={setChosenGrimoire}
        options={grimoires.map((grimoire) =>
          grimoireOption(
            grimoire,
            !grimoire.active && grimoire.id !== grimoireId,
          ),
        )}
      />
      {target !== undefined && target.id !== source.id && (
        <Notice>
          {PASSAGES_COPY.passageLeaves(
            passage.name,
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
