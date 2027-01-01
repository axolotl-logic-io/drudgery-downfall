import { useTranslations } from "next-intl";
import { useState } from "react";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { GoalChoice } from "@/web/features/goals/goal-option.ts";
import { passageName } from "@/web/features/passages/item-words.ts";

interface PassageChoice {
  readonly id: string;
  readonly name: string | null;
  readonly type: PassageKind;
}

interface Destination<Goal, Passage> {
  readonly goalId: string;
  readonly goal: Goal | undefined;
  readonly passage: Passage | undefined;
  readonly chooseGoal: (id?: string) => void;
  readonly passageField: {
    readonly value: string;
    readonly onValueChange: (id: string) => void;
    readonly options: readonly {
      value: string;
      label: string;
    }[];
  };
}

function usePassageDestination<
  Passage extends PassageChoice,
  Goal extends GoalChoice & { readonly passages: readonly Passage[] },
>(
  goals: readonly Goal[],
  initialGoalId: string,
  { id: from, type: kind }: Pick<PassageChoice, "id" | "type">,
): Destination<Goal, Passage> {
  const t = useTranslations();
  const [chosenGoal, setChosenGoal] = useState<string | undefined>(undefined);
  const [chosenPassage, setChosenPassage] = useState<string | undefined>(undefined);
  const goalId = chosenGoal ?? initialGoalId;
  function chooseGoal(id?: string): void {
    setChosenGoal(id);
    setChosenPassage(undefined);
  }
  const goal = goals.find(({ id }) => id === goalId);
  const passages = goal?.passages.filter(({ id }) => id !== from) ?? [];
  const passage =
    passages.find(({ id }) => id === chosenPassage) ??
    passages.find(({ type }) => type === kind) ??
    passages[0];
  return {
    goalId,
    goal,
    passage,
    chooseGoal,
    passageField: {
      value: passage?.id ?? "",
      onValueChange: setChosenPassage,
      options: passages.map((each) => ({ value: each.id, label: passageName(t, each) })),
    },
  };
}

export { usePassageDestination };
