"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useTranslations } from "next-intl";
import { type JSX, useRef, useState } from "react";
import { ratePairAction } from "@/actions/features/priorities/priority-actions.ts";
import { Button } from "@/client/base/button.tsx";
import { Card, CardBody } from "@/client/base/card.tsx";
import { EmptyText } from "@/client/base/form-message.tsx";
import { Icon } from "@/client/base/icon.tsx";
import { Medallion } from "@/client/base/medallion.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { Tab, TabList } from "@/client/base/tabs.tsx";
import { Heading } from "@/client/base/typography.tsx";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/client/features/grimoires/use-grimoire-action.ts";
import { TaskDialog } from "@/client/features/passages/task-dialog.tsx";
import { TaskTitle } from "@/client/features/passages/task-row-parts.tsx";
import {
  runIn,
  usePassageChangeAction,
} from "@/client/features/passages/use-passage-changes.ts";
import { useNextFocus } from "@/client/shared/use-next-focus.ts";
import type { OneOffTask } from "@/domain/features/inbox/inbox-task.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type {
  PriorityItem,
  PriorityKind,
  PriorityPairs,
} from "@/domain/features/priorities/priority-pair.ts";
import {
  PRIORITY_KINDS,
  PRIORITY_RESULTS,
} from "@/shared/constants/priorities.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const SCORES = { win: "1–0", draw: "½–½", loss: "0–1" } as const;

const NO_CONTENTS: readonly Task[] = [];

// Each knight faces the other, on a background that contrasts with it.
const KNIGHTS = {
  first: { tone: "light", facing: "-scale-x-100" },
  second: { tone: "dark", facing: "" },
} as const;

function EditableTask({ task }: { readonly task: OneOffTask }): JSX.Element {
  const { grimoire, passage } = task;
  const { run, busy } = usePassageChangeAction();
  const [opener, setOpener] = useState<HTMLElement | undefined>();
  return (
    <>
      <TaskTitle
        task={task}
        passage={passage}
        busy={busy}
        variant="title"
        onEdit={setOpener}
      />
      {opener !== undefined && (
        <TaskDialog
          task={task}
          passage={passage}
          passageHref={grimoirePath(grimoire.id, passage.id)}
          contents={NO_CONTENTS}
          onSave={runIn(grimoire.id, run)}
          finalFocus={(): false => {
            opener.focus();
            return false;
          }}
          onClosed={(): void => {
            setOpener(undefined);
          }}
        />
      )}
    </>
  );
}

function Contender({
  item: { name, grimoire, passage, task },
  side,
}: {
  readonly item: PriorityItem;
  readonly side: "first" | "second";
}): JSX.Element {
  const t = useTranslations();
  const { tone, facing } = KNIGHTS[side];
  const place: string | null =
    grimoire !== null && passage !== null
      ? t("home.passageName", { grimoire, passage })
      : grimoire;
  return (
    <Card as="div" className="min-w-0 flex-1">
      <CardBody>
        <div className="flex items-center gap-3">
          <Medallion tone={tone}>
            <span className="text-sm/none flex size-full flex-col items-center justify-center font-heading font-semibold">
              <Icon
                name="chess-knight"
                className={facing}
                line="glyph"
                size="heading"
              />
              {t(`priorities.${side}`)}
            </span>
          </Medallion>
          <div className="min-w-0">
            <Heading as="h3" size="subsection">
              {task === null ? name : <EditableTask task={task} />}
            </Heading>
            <p className="text-sm wrap-anywhere text-muted">{place}</p>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

function PriorityMatch({
  kind,
  pair,
}: {
  readonly kind: PriorityKind;
  readonly pair: PriorityPairs[PriorityKind];
}): JSX.Element {
  const t = useTranslations();
  const report = useGrimoireActionNotification();
  const { start, busy } = useGrimoireAction(
    ratePairAction,
    t("priorities.failed"),
  );
  const settledRef = useRef<HTMLHeadingElement>(null);
  const focusNext = useNextFocus(pair === null);
  if (pair === null) {
    return (
      <Stack gap={2}>
        <Heading ref={settledRef} tabIndex={-1}>
          {t(`priorities.settled.${kind}`)}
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
        <Contender item={first} side="first" />
        <span className="self-center font-heading text-lg text-muted">
          {t("priorities.versus")}
        </span>
        <Contender item={second} side="second" />
      </div>
      <fieldset
        aria-label={t("priorities.resultLabel")}
        className="grid grid-cols-3 gap-2"
      >
        {PRIORITY_RESULTS.map((result) => (
          <Button
            busy={busy}
            key={result}
            onClick={(): void => {
              focusNext(() => settledRef.current);
              start(
                { kind, first: first.id, second: second.id, result },
                { report },
              );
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

function Priorities({ pairs }: { readonly pairs: PriorityPairs }): JSX.Element {
  const t = useTranslations();
  return (
    <Tabs.Root className="flex min-w-0 flex-col gap-4" defaultValue="task">
      <TabList aria-label={t("priorities.kindsLabel")} variant="segmented">
        {PRIORITY_KINDS.map((kind) => (
          <Tab key={kind} value={kind} variant="segmented">
            {t(`priorities.kinds.${kind}`)}
          </Tab>
        ))}
      </TabList>
      {PRIORITY_KINDS.map((kind) => (
        <Tabs.Panel key={kind} value={kind}>
          <PriorityMatch kind={kind} pair={pairs[kind]} />
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}

export { Priorities };
