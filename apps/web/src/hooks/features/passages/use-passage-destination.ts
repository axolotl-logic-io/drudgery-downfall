import { useMemo, useState } from "react";
import type { GrimoireChoice } from "@/components/features/grimoires/grimoire-option.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";

interface PassageChoice {
  readonly id: string;
  readonly name: string;
  readonly type: PassageKind;
}

interface Destination<Grimoire, Passage> {
  readonly grimoireId: string;
  readonly grimoire: Grimoire | undefined;
  readonly passage: Passage | undefined;
  readonly chooseGrimoire: (id?: string) => void;
  readonly passageField: {
    readonly value: string;
    readonly onValueChange: (id: string) => void;
    readonly options: readonly {
      value: string;
      label: string;
      description?: string;
    }[];
  };
}

// When the grimoire changes, select its first available passage.
function usePassageDestination<
  Passage extends PassageChoice,
  Grimoire extends GrimoireChoice & { readonly passages: readonly Passage[] },
>(
  grimoires: readonly Grimoire[],
  initialGrimoireId: string,
  omitPassage?: string,
): Destination<Grimoire, Passage> {
  const [chosenGrimoire, setChosenGrimoire] = useState<string | undefined>(
    undefined,
  );
  const [chosenPassage, setChosenPassage] = useState<string | undefined>(
    undefined,
  );
  const grimoireId = chosenGrimoire ?? initialGrimoireId;
  function chooseGrimoire(id?: string): void {
    setChosenGrimoire(id);
    setChosenPassage(undefined);
  }
  const { grimoire, passage, options } = useMemo(() => {
    const target = grimoires.find(({ id }) => id === grimoireId);
    const passages =
      target?.passages.filter(({ id }) => id !== omitPassage) ?? [];
    return {
      grimoire: target,
      passage: passages.find(({ id }) => id === chosenPassage) ?? passages[0],
      options: passages.map(({ id, name, type }) => ({
        value: id,
        label: name,
        description: PASSAGES_COPY.kinds[type],
      })),
    };
  }, [chosenPassage, omitPassage, grimoireId, grimoires]);
  return {
    grimoireId,
    grimoire,
    passage,
    chooseGrimoire,
    passageField: {
      value: passage?.id ?? "",
      onValueChange: setChosenPassage,
      options,
    },
  };
}

export { usePassageDestination };
