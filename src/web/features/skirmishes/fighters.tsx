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
import { HeartMeter } from "@/web/features/health/heart-meter.tsx";
import { HeldPotions } from "@/web/features/potions/held-potions.tsx";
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
        className="px-3"
        onClick={onGive}
        variant="secondary"
      >
        {t(`skirmish.${deed}`)}
      </Button>
    );
  }
  return (
    <TextLink className="inline-flex min-h-target items-center text-sm" href={STORE_PATH}>
      {t("skirmish.buyPotion")}
    </TextLink>
  );
}

function FighterRow({
  fighter: { health },
  name,
  isOwn,
  attack,
  children,
}: {
  readonly fighter: SkirmishFighter;
  readonly name: string;
  readonly isOwn: boolean;
  readonly attack: number | undefined;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const need = needOf(health, attack);
  return (
    <li className="flex min-h-17 items-center gap-3 border-t border-line-row py-1.5">
      <div className="h-9 w-10 shrink-0">
        <HeartMeter health={health} name={t("skirmish.healthOf", { fighter: name })} />
      </div>
      <div className="min-w-0 flex-1 leading-snug">
        <p className={mergeClasses("wrap-anywhere", isOwn && "font-bold")}>{name}</p>
        <p className="flex flex-wrap gap-x-2.5 text-sm">
          <span className="whitespace-nowrap tabular-nums">
            <strong className="text-health">{formatAmount(health)}</strong>{" "}
            <span className="text-muted">{t("health.outOf", { max: MAX_HEALTH })}</span>
          </span>
          {need !== "hurt" && <span className="text-health">{t(NEED_TEXTS[need])}</span>}
        </p>
      </div>
      {children}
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
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Heading className="mb-1 text-primary" id={headingId}>
        {t("skirmish.fighters")}
      </Heading>
      <HeldPotions potions={potions} />
      <ul className="mt-2">
        {fighters.map((fighter) => {
          const { id, health } = fighter;
          const name = fighterName(t, fighter, own);
          const potion = potionFor(health);
          return (
            <FighterRow attack={attack} fighter={fighter} isOwn={id === own} key={id} name={name}>
              {potion !== undefined && hasDeed(health, attack, potions) && (
                <Deed
                  busy={busy}
                  isCarried={potions[potion] > 0}
                  name={name}
                  onGive={(): void => {
                    start(() => givePotionAction({ potion, fighter: id }));
                  }}
                  potion={potion}
                />
              )}
            </FighterRow>
          );
        })}
      </ul>
    </section>
  );
}

export { Fighters };
