import { useCallback, useMemo, useState } from "react";
import type { ListType } from "@/lists/list.ts";
import type { QuestSharing } from "@/quests/membership.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";
import { QUEST_SHARING_COPY } from "@/ui/copy/quest-members.ts";

interface QuestChoice {
  readonly id: string;
  readonly name: string;
  readonly sharing: QuestSharing;
}

interface ScrollChoice {
  readonly id: string;
  readonly name: string;
  readonly type: ListType;
}

interface Destination<Quest, Scroll> {
  readonly questId: string;
  readonly quest: Quest | undefined;
  readonly scroll: Scroll | undefined;
  readonly chooseQuest: (id?: string) => void;
  readonly scrollField: {
    readonly value: string;
    readonly onValueChange: (id: string) => void;
    readonly options: readonly {
      value: string;
      label: string;
      description?: string;
    }[];
  };
}

function questOption(
  { id, name, sharing }: QuestChoice,
  disabled = false,
): { value: string; label: string; disabled: boolean } {
  return {
    value: id,
    label: QUEST_SHARING_COPY.option(name, sharing),
    disabled,
  };
}

// When the quest changes, select its first available scroll.
function useScrollDestination<
  Scroll extends ScrollChoice,
  Quest extends QuestChoice & { readonly lists: readonly Scroll[] },
>(
  quests: readonly Quest[],
  initialQuestId: string,
  omitScroll?: string,
): Destination<Quest, Scroll> {
  const [chosenQuest, setChosenQuest] = useState<string | undefined>(undefined);
  const [chosenScroll, setChosenScroll] = useState<string | undefined>(
    undefined,
  );
  const questId = chosenQuest ?? initialQuestId;
  const chooseQuest = useCallback((id?: string): void => {
    setChosenQuest(id);
    setChosenScroll(undefined);
  }, []);
  const { quest, scroll, options } = useMemo(() => {
    const target = quests.find(({ id }) => id === questId);
    const lists = target?.lists.filter(({ id }) => id !== omitScroll) ?? [];
    return {
      quest: target,
      scroll: lists.find(({ id }) => id === chosenScroll) ?? lists[0],
      options: lists.map(({ id, name, type }) => ({
        value: id,
        label: name,
        description: LISTS_COPY.types[type],
      })),
    };
  }, [chosenScroll, omitScroll, questId, quests]);
  return {
    questId,
    quest,
    scroll,
    chooseQuest,
    scrollField: {
      value: scroll?.id ?? "",
      onValueChange: setChosenScroll,
      options,
    },
  };
}

export { questOption, useScrollDestination };
