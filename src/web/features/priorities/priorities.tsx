"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef } from "react";
import { ratePairAction } from "@/actions/features/priorities/priority-actions.ts";
import type { OneOffTask } from "@/domain/features/priorities/one-off-task.ts";
import type { PriorityPair, RankedTask } from "@/domain/features/priorities/priority-pair.ts";
import { PRIORITY_RESULTS } from "@/shared/constants/priorities.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { Card, CardBody } from "@/web/base/card.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { Medallion } from "@/web/base/medallion.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import { TaskTitle } from "@/web/features/passages/task-row-parts.tsx";
import { TaskRanking } from "@/web/features/priorities/task-ranking.tsx";
import { useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

const SCORES = { win: "1–0", draw: "½–½", loss: "0–1" } as const;

// Each knight faces the other, on a background that contrasts with it.
const KNIGHTS = {
  first: { tone: "light", facing: "-scale-x-100" },
  second: { tone: "dark", facing: "" },
} as const;

function Contender({
  task,
  side,
}: {
  readonly task: OneOffTask;
  readonly side: "first" | "second";
}): JSX.Element {
  const t = useTranslations();
  const { tone, facing } = KNIGHTS[side];
  return (
    <Card as="div" className="min-w-0 flex-1">
      <CardBody>
        <div className="flex items-center gap-3">
          <Medallion tone={tone}>
            <span className="text-sm/none flex size-full flex-col items-center justify-center font-heading font-semibold">
              <Icon name="chess-knight" className={facing} line="glyph" size="heading" />
              {t(`priorities.${side}`)}
            </span>
          </Medallion>
          <div className="min-w-0">
            <Heading as="h3" size="subsection">
              <TaskTitle task={task} href={goalPath(task.goal.id, task.id)} variant="title" />
            </Heading>
            <p className="text-sm wrap-anywhere text-muted">
              {t("goalsPage.collectionIn", {
                collection: passageName(t, task.passage),
                goal: task.goal.name,
              })}
            </p>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

function PriorityMatch({ pair }: { readonly pair: PriorityPair | null }): JSX.Element {
  const t = useTranslations();
  const { start, busy } = useAction(t("priorities.failed"));
  const settledRef = useRef<HTMLHeadingElement>(null);
  const focusNext = useNextFocus(pair === null);
  if (pair === null) {
    return (
      <Stack gap={2}>
        <Heading ref={settledRef} tabIndex={-1}>
          {t("priorities.settled")}
        </Heading>
        <EmptyText>{t("priorities.settledDetail")}</EmptyText>
      </Stack>
    );
  }
  const [first, second] = pair;
  return (
    <Stack gap={4}>
      <Heading>{t("priorities.question")}</Heading>
      <div aria-live="polite" className="flex flex-col gap-3 sm:flex-row">
        <Contender task={first} side="first" />
        <span className="self-center font-heading text-lg text-muted">
          {t("priorities.versus")}
        </span>
        <Contender task={second} side="second" />
      </div>
      <fieldset aria-label={t("priorities.resultLabel")} className="grid grid-cols-3 gap-2">
        {PRIORITY_RESULTS.map((result) => (
          <Button
            busy={busy}
            key={result}
            onClick={(): void => {
              focusNext(() => settledRef.current);
              start(() => ratePairAction({ first: first.id, second: second.id, result }));
            }}
            variant="secondary"
          >
            <span className="flex flex-col items-center sm:flex-row sm:gap-2">
              <span aria-hidden="true" className="whitespace-nowrap">
                {SCORES[result]}
              </span>
              {t(`priorities.results.${result}`)}
            </span>
          </Button>
        ))}
      </fieldset>
    </Stack>
  );
}

function Priorities({
  pair,
  ranking,
}: {
  readonly pair: PriorityPair | null;
  readonly ranking: readonly RankedTask[];
}): JSX.Element {
  return (
    <Stack gap={6}>
      <PriorityMatch pair={pair} />
      <TaskRanking tasks={ranking} />
    </Stack>
  );
}

export { Priorities };
