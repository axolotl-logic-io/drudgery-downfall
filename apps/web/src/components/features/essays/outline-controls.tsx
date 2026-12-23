"use client";

import Link from "next/link";
import type { JSX, RefObject } from "react";
import { Button } from "@/components/base/button.tsx";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { EssayGoalProgress } from "@/components/features/essays/essay-goal-progress.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { NodeId, OutlineNode } from "@/domain/features/essays/outline.ts";
import { paragraphPath } from "@/util/features/essays/essay-path.ts";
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
    <p className="text-sm text-muted tabular-nums">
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
    <div
      className={mergeClasses("border-y border-line/55 bg-surface p-2", layout)}
    >
      <p className="font-heading text-sm font-semibold">{COPY.essayTotal}</p>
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
