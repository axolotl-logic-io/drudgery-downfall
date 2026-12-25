"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX, RefObject } from "react";
import { Button } from "@/components/base/button.tsx";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { EssayDock } from "@/components/features/essays/essay-dock.tsx";
import { EssayGoalProgress } from "@/components/features/essays/essay-goal-progress.tsx";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { NodeId, OutlineNode } from "@/domain/features/essays/outline.ts";
import { paragraphPath } from "@/util/features/essays/essay-path.ts";

function OutlineTotals({
  words,
  paragraphs,
  wordGoal,
}: {
  readonly words: number;
  readonly paragraphs: number;
  readonly wordGoal: number | null;
}): JSX.Element {
  const t = useTranslations();
  let totals: JSX.Element = (
    <p className="text-sm text-muted tabular-nums">
      {t("essay.summary", { words, paragraphs })}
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
      className={mergeClasses(
        "border-y border-line-soft bg-surface p-2",
        layout,
      )}
    >
      <p className="font-heading text-sm font-semibold">
        {t("essay.essayTotal")}
      </p>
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
  onAddSection,
}: {
  readonly address: EssayAddress;
  readonly nodes: readonly OutlineNode[];
  readonly after: NodeId | undefined;
  readonly sectionRef: RefObject<HTMLButtonElement | null>;
  readonly busy: boolean;
  readonly onAddSection: () => void;
}): JSX.Element {
  const t = useTranslations();
  const first = nodes.find(({ kind }) => kind === "paragraph");
  let writeTo = paragraphPath(address, { place: { kind: "end" } });
  if (first !== undefined) {
    writeTo = paragraphPath(address, { id: after ?? first.id });
  }
  return (
    <EssayDock label={t("essay.dock")} placement="sticky">
      <Link href={writeTo} {...buttonAppearance({ size: "sm", docked: true })}>
        <Icon name="pencil" />
        {t("essay.write")}
      </Link>
      <Link
        href={paragraphPath(address, { place: { kind: "end" } })}
        {...buttonAppearance({ size: "sm", docked: true, variant: "link" })}
      >
        <Icon name="list-essay" />
        {t("essay.paragraph")}
      </Link>
      <Button
        ref={sectionRef}
        size="sm"
        docked={true}
        variant="secondary"
        disabled={busy}
        onClick={onAddSection}
        icon="section"
      >
        {t("essay.section")}
      </Button>
    </EssayDock>
  );
}

export { OutlineDock, OutlineTotals };
