"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { changeSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import type { SkirmishGains } from "@/domain/features/health/health.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { Translate } from "@/i18n/translate.ts";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Card } from "@/web/base/card.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/web/features/fights/monster-art-classes.ts";
import { MonsterArtCredit } from "@/web/features/fights/monster-art-credit.tsx";
import { type Ending, outcomeEnding } from "@/web/features/skirmishes/outcome-ending.ts";
import { useAction } from "@/web/shared/use-action.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

interface SkirmishEndProps {
  readonly view: SkirmishView;
  /** Left out for someone who is signed out. */
  readonly viewer: SkirmishViewer | undefined;
}

function endingOf(t: Translate, { view, viewer }: SkirmishEndProps): Ending {
  if (viewer?.standing === "removed") {
    return { heading: t("fights.heading"), text: t("skirmish.ended.removed") };
  }
  if (view.outcome === undefined) {
    return {
      heading: t("skirmish.ended.fled", { monster: view.monster.name }),
      text: t("skirmish.ended.fledText"),
    };
  }
  return outcomeEnding(t, view.outcome, view, viewer);
}

function LootItem({
  label,
  icon,
  amount,
}: {
  readonly label: string;
  readonly icon: "coins" | "sparkle";
  readonly amount: number | undefined;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex items-center gap-1.5 font-heading text-2xl font-semibold tabular-nums">
        <Icon name={icon} tone="experience" />
        {amount === undefined ? t("skirmish.ended.noPrize") : formatCount(amount)}
      </dd>
    </div>
  );
}

/** What a won fight gave the reader. */
function Loot({ prize }: Pick<SkirmishGains, "prize">): JSX.Element {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-2 rounded-box border border-line-soft bg-muted-surface p-4">
      <Heading as="h3" size="subsection">
        {t("skirmish.ended.loot")}
      </Heading>
      <dl className="grid grid-cols-2 gap-4">
        <LootItem amount={prize?.gold} icon="coins" label={t("skirmish.ended.gold")} />
        <LootItem
          amount={prize?.experience}
          icon="sparkle"
          label={t("skirmish.ended.experience")}
        />
      </dl>
    </div>
  );
}

function EndFacts({ view, viewer }: SkirmishEndProps): JSX.Element {
  const t = useTranslations();
  const { monster, outcome, hitPointsLeft } = view;
  const facts: (readonly [string, string])[] = [];
  if (outcome !== undefined && outcome !== "slaying") {
    facts.push([monster.name, t("skirmish.ended.survived", { left: hitPointsLeft })]);
  }
  if (viewer?.gains !== undefined) {
    const { damage, gains } = viewer;
    facts.push(
      [t("skirmish.ended.youDealt"), t("skirmish.ended.damage", { damage })],
      [t("skirmish.ended.totalGained"), t("skirmish.ended.total", { ...gains.total })],
    );
  }
  return (
    <dl className="grid grid-cols-fight-stats empty:hidden">
      {facts.map(([label, value]) => (
        <div
          className="col-span-full grid grid-cols-subgrid gap-x-5 border-t border-line-row py-2"
          key={label}
        >
          <dt className="font-semibold text-muted">{label}</dt>
          <dd className="text-balance">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function UndoFlee({ skirmish }: { readonly skirmish: SkirmishId }): JSX.Element {
  const t = useTranslations();
  const { start, busy } = useAction(t("skirmish.changeFailed"));
  return (
    <Button
      busy={busy}
      onClick={(): void => {
        start(() => changeSkirmishAction({ kind: "undo-flee", skirmish }));
      }}
      variant="secondary"
    >
      {t("skirmish.ended.undoFlee")}
    </Button>
  );
}

/** A host who fled alone can return, like anyone whose fight goes on without them. */
function canUndoFlee(
  { outcome, fighters }: SkirmishView,
  { standing, isHost, fighter }: SkirmishViewer,
): boolean {
  return outcome === undefined
    ? standing === "fled"
    : outcome === "fled" && isHost && fighters.every(({ id }) => id === fighter);
}

/** Says how a skirmish ended, or that it goes on without the reader. */
function SkirmishEndCard({
  children,
  ...props
}: SkirmishEndProps & {
  /** Where the reader can go from here. */
  readonly children?: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const { view, viewer } = props;
  const { monster } = view;
  const { heading, text } = endingOf(t, props);
  return (
    <Card
      aria-labelledby="skirmish-end"
      className="mx-auto flex w-full max-w-3xl overflow-hidden max-sm:flex-col"
    >
      <div className={mergeClasses("grid shrink-0 place-items-center p-6", MONSTER_INK)}>
        <div className="size-28 sm:size-40">
          <MonsterArt monster={monster} />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-7">
        <Heading className="text-primary" id="skirmish-end" size="page">
          {heading}
        </Heading>
        <p>{text}</p>
        {view.outcome === "slaying" && viewer?.gains !== undefined && (
          <Loot prize={viewer.gains.prize} />
        )}
        <EndFacts {...props} />
        <div className="flex flex-wrap gap-2 empty:hidden">
          {children}
          {viewer !== undefined && canUndoFlee(view, viewer) && (
            <UndoFlee skirmish={viewer.skirmish} />
          )}
        </div>
      </div>
    </Card>
  );
}

/** The page of a skirmish that is over, at least for the reader. */
function SkirmishEnd(props: SkirmishEndProps): JSX.Element {
  const t = useTranslations();
  return (
    <PageWorkspace>
      <SkirmishEndCard {...props}>
        <Link href={FIGHT_PATH} {...buttonAppearance({})}>
          {t("fights.choose")}
        </Link>
      </SkirmishEndCard>
      <MonsterArtCredit />
    </PageWorkspace>
  );
}

export type { SkirmishEndProps };
export { SkirmishEnd, SkirmishEndCard };
