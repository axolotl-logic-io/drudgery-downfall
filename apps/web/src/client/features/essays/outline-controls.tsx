"use client";

import Link from "next/link";
import type { JSX, RefObject } from "react";
import { Button } from "@/client/shared/ui/button.tsx";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { NodeId, OutlineNode } from "@/shared/domain/essays/outline.ts";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import { EssayGoalProgress } from "@/shared/presentation/essays/essay-goal-progress.tsx";
import { paragraphPath } from "@/shared/presentation/essays/paragraph.ts";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { EssayDock } from "./essay-dock.tsx";
import { DOCK_ACTION } from "./essay-dock-classes.ts";

function OutlineTotals({
  words,
  paragraphs,
  wordGoal,
}: {
  readonly words: number;
  readonly paragraphs: number;
  readonly wordGoal: number | null;
}): JSX.Element {
  let totals: JSX.Element = (
    <p className="text-muted text-sm tabular-nums">
      {COPY.summary(words, paragraphs)}
    </p>
  );
  let layout = "flex flex-wrap items-baseline justify-between gap-x-3";
  if (wordGoal !== null) {
    layout = "grid gap-1";
    totals = (
      <EssayGoalProgress
        words={words}
        paragraphs={paragraphs}
        wordGoal={wordGoal}
      />
    );
  }
  return (
    <div className={`border-line/55 border-y bg-surface p-2 ${layout}`}>
      <p className="font-heading font-semibold text-sm">{COPY.essayTotal}</p>
      {totals}
    </div>
  );
}

function OutlineDock({
  address,
  nodes,
  after,
  sectionRef,
  busy,
  addSection,
}: {
  readonly address: EssayAddress;
  readonly nodes: readonly OutlineNode[];
  readonly after: NodeId | undefined;
  readonly sectionRef: RefObject<HTMLButtonElement | null>;
  readonly busy: boolean;
  readonly addSection: () => void;
}): JSX.Element {
  const first = nodes.find(({ kind }) => kind === "paragraph");
  let writeTo = paragraphPath(address, {});
  if (first !== undefined) {
    writeTo = paragraphPath(address, { id: after ?? first.id });
  }
  return (
    <EssayDock label={COPY.dock}>
      <Link
        href={writeTo}
        {...buttonAppearance({ className: DOCK_ACTION, size: "sm" })}
      >
        <Icon name="pencil" />
        {COPY.write}
      </Link>
      <Link
        href={paragraphPath(address, {})}
        {...buttonAppearance({
          className: DOCK_ACTION,
          size: "sm",
          variant: "link",
        })}
      >
        <Icon name="list-essay" />
        {COPY.paragraph}
      </Link>
      <Button
        className={DOCK_ACTION}
        ref={sectionRef}
        size="sm"
        variant="secondary"
        disabled={busy}
        onClick={addSection}
        icon="section"
      >
        {COPY.section}
      </Button>
    </EssayDock>
  );
}

export { OutlineDock, OutlineTotals };
