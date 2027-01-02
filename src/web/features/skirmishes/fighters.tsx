"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import { givePotionAction } from "@/actions/features/potions/potion-actions.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { PotionCounts, PotionKind } from "@/domain/features/potions/potions.ts";
import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import { potionFor } from "@/rules/features/potions/potions.ts";
import { STORE_PATH } from "@/shared/constants/routes.ts";
import type { SkirmishFighter, SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { Button } from "@/web/base/button.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Heading, TextLink } from "@/web/base/typography.tsx";
import { HealthMeter } from "@/web/features/health/health-meter.tsx";
import { PotionArt } from "@/web/features/potions/potion-art.tsx";
import { fighterName } from "@/web/features/skirmishes/fighter-names.ts";
import { isDoomed, sharedAttack } from "@/web/features/skirmishes/fighters-in-need.ts";
import { useAction } from "@/web/shared/use-action.ts";
import { formatAmount } from "@/web/shared/utils/count.ts";

/** At this health, or less, a row says that someone is low. */
const LOW_HEALTH = 25;

/** How much someone needs a potion. Someone who is only hurt can wait. */
type Need = "dead" | "doomed" | "low" | "hurt";

const NEED_TEXTS = {
  dead: "skirmish.dead",
  doomed: "skirmish.wontSurvive",
  low: "skirmish.lowHealth",
} as const satisfies Record<Exclude<Need, "hurt">, string>;

/* On a phone, the name is above the bar. The columns are the same in every row. */
const ROW = "grid items-center gap-x-4 gap-y-1.5 border-t border-line-row py-2 min-h-16";
const COLUMNS = {
  withDeeds:
    "grid-cols-[minmax(0,1fr)_2rem_7.5rem] sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_2rem_8rem]",
  calm: "grid-cols-[minmax(0,1fr)_2rem] sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_2rem]",
};

function needOf(health: number, attack: number | undefined): Need {
  if (health === 0) {
    return "dead";
  }
  if (isDoomed({ health }, attack)) {
    return "doomed";
  }
  return health <= LOW_HEALTH ? "low" : "hurt";
}

/** Whether a row has something at its end. Someone who is only hurt isn't sent to the Store. */
function hasDeed(health: number, attack: number | undefined, potions: PotionCounts): boolean {
  const potion = potionFor(health);
  return potion !== undefined && (potions[potion] > 0 || needOf(health, attack) !== "hurt");
}

/** The button that helps someone, or the way to the potion that it needs. */
function Deed({
  name,
  potion,
  isCarried,
  busy,
  onGive,
}: {
  readonly name: string;
  readonly potion: PotionKind;
  readonly isCarried: boolean;
  readonly busy: boolean;
  readonly onGive: () => void;
}): JSX.Element {
  const t = useTranslations();
  const deed = potion === "healing" ? "heal" : "resurrect";
  if (isCarried) {
    return (
      <Button
        aria-label={t(`skirmish.${deed}Named`, { fighter: name })}
        busy={busy}
        className="w-full gap-0.5 px-1.5"
        onClick={onGive}
        variant="secondary"
      >
        <PotionArt className="w-6 shrink-0" kind={potion} />
        {t(`skirmish.${deed}`)}
      </Button>
    );
  }
  return (
    <TextLink className="text-center text-sm" href={STORE_PATH}>
      {t("skirmish.buyPotion")}
    </TextLink>
  );
}

function FighterRow({
  fighter: { health },
  name,
  attack,
  columns,
  children,
}: {
  readonly fighter: SkirmishFighter;
  readonly name: string;
  readonly attack: number | undefined;
  readonly columns: string;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const need = needOf(health, attack);
  return (
    <li className={mergeClasses(ROW, columns)}>
      <p className="max-sm:col-span-2">
        <strong className="font-semibold wrap-anywhere">{name}</strong>
        {need !== "hurt" && (
          <span
            className={mergeClasses(
              "block text-sm",
              need === "low" ? "text-muted" : "font-semibold text-health",
            )}
          >
            {t(NEED_TEXTS[need])}
          </span>
        )}
      </p>
      <div className="col-start-1 sm:col-start-2">
        <HealthMeter
          aria-label={t("skirmish.healthOf", { fighter: name })}
          max={MAX_HEALTH}
          min={0}
          value={health}
        />
      </div>
      <span className="text-end tabular-nums">{formatAmount(health)}</span>
      {children !== undefined && (
        <div className="grid max-sm:col-start-3 max-sm:row-span-2 max-sm:row-start-1">
          {children}
        </div>
      )}
    </li>
  );
}

/** Everyone in the fight, lowest health first, each with what would help them. */
function Fighters({
  view,
  own,
  potions,
}: {
  readonly view: Pick<SkirmishView, "fighters" | "monster" | "schedule">;
  readonly own: FighterId | undefined;
  readonly potions: PotionCounts;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const { start, busy } = useAction(t("potions.useFailed"));
  const attack = sharedAttack(view);
  const fighters = view.fighters.toSorted((a, b) => a.health - b.health);
  const isCalm = !fighters.some(({ health }) => hasDeed(health, attack, potions));
  return (
    <section aria-labelledby={headingId}>
      <Heading className="text-primary" id={headingId}>
        {t("skirmish.fighters")}
      </Heading>
      <p className="mb-3 text-muted text-sm">
        {t("skirmish.potions", { ...potions, total: potions.healing + potions.resurrection })}
      </p>
      <ul className="border-line-row border-b">
        {fighters.map((fighter) => {
          const { id, health } = fighter;
          const name = fighterName(t, fighter, own);
          const potion = potionFor(health);
          return (
            <FighterRow
              attack={attack}
              columns={isCalm ? COLUMNS.calm : COLUMNS.withDeeds}
              fighter={fighter}
              key={id}
              name={name}
            >
              {potion !== undefined && hasDeed(health, attack, potions) ? (
                <Deed
                  busy={busy}
                  isCarried={potions[potion] > 0}
                  name={name}
                  onGive={(): void => {
                    start(() => givePotionAction({ potion, fighter: id }));
                  }}
                  potion={potion}
                />
              ) : undefined}
            </FighterRow>
          );
        })}
      </ul>
    </section>
  );
}

export { Fighters };
