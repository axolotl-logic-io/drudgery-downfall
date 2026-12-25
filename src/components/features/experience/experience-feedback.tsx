"use client";

import { useTranslations } from "next-intl";
import {
  createContext,
  type JSX,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { FormStatus } from "@/components/base/form-message.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import {
  experienceSound,
  playSound,
} from "@/components/features/sounds/sound-effects.ts";
import type {
  FeedbackTotals,
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/features/experience/feedback-totals.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { circleAt, titleOf } from "@/rules/features/experience/experience.ts";

interface ExperienceSnapshot extends FeedbackTotals {
  readonly user: UserId;
}

interface Gain {
  readonly experience: number;
  readonly circle: number | undefined;
  readonly healing: number;
  readonly damage: readonly MonsterDamage[];
  readonly slain: readonly MonsterSlayings["monster"][];
}

interface ExperienceGain extends Gain {
  readonly revision: number;
}

const FIRST_MESSAGE_MS = 2500;
const FURTHER_MESSAGE_MS = 1500;
const BIG_NEWS_MS = 2000;
const ExperienceContext = createContext<
  ((snapshot: ExperienceSnapshot | undefined) => void) | undefined
>(undefined);
ExperienceContext.displayName = "Experience";

function MessageEnd(): JSX.Element {
  const t = useTranslations();
  return <span className="sr-only">{t("experience.messageEnd")}</span>;
}

function circleReached(before: number, after: number): number | undefined {
  const circle = circleAt(after);
  if (circle > circleAt(before)) {
    return circle;
  }
  return undefined;
}

function damageSince(
  before: readonly MonsterDamage[],
  after: readonly MonsterDamage[],
): readonly MonsterDamage[] {
  const previous = new Map(
    before.map(({ monster, amount }) => [monster.id, amount]),
  );
  return after.flatMap(({ monster, amount }) => {
    const dealt = amount - (previous.get(monster.id) ?? 0);
    if (dealt > 0) {
      return [{ monster, amount: dealt }];
    }
    return [];
  });
}

function slainSince(
  before: readonly MonsterSlayings[],
  after: readonly MonsterSlayings[],
): readonly MonsterSlayings["monster"][] {
  const previous = new Map(
    before.map(({ monster, count }) => [monster.id, count]),
  );
  return after.flatMap(({ monster, count }) => {
    if (count > (previous.get(monster.id) ?? 0)) {
      return [monster];
    }
    return [];
  });
}

function gainBetween(before: FeedbackTotals, after: FeedbackTotals): Gain {
  const hasActed =
    after.checkOffs > before.checkOffs || after.wordSaves > before.wordSaves;
  let healing = 0;
  let damage: readonly MonsterDamage[] = [];
  if (hasActed) {
    healing = Math.max(0, after.healing - before.healing);
    damage = damageSince(before.damage, after.damage);
  }
  return {
    experience: after.experience - before.experience,
    circle: circleReached(before.experience, after.experience),
    healing,
    damage,
    slain: slainSince(before.slain, after.slain),
  };
}

function displayMs({
  experience,
  circle,
  healing,
  damage,
  slain,
}: Gain): number {
  const single = [experience > 0, circle !== undefined, healing > 0];
  const messages = single.filter(Boolean).length + damage.length + slain.length;
  const time = FIRST_MESSAGE_MS + (messages - 1) * FURTHER_MESSAGE_MS;
  return circle !== undefined || slain.length > 0 ? time + BIG_NEWS_MS : time;
}

function ExperienceFeedback({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const previousRef = useRef<ExperienceSnapshot | undefined>(undefined);
  const [gain, setGain] = useState<ExperienceGain | undefined>(undefined);
  const report = useCallback(
    (snapshot: ExperienceSnapshot | undefined): void => {
      const before = previousRef.current;
      previousRef.current = snapshot;
      if (snapshot === undefined || before?.user !== snapshot.user) {
        setGain(undefined);
        return;
      }
      const next = gainBetween(before, snapshot);
      if (
        next.experience > 0 ||
        next.healing > 0 ||
        next.damage.length > 0 ||
        next.slain.length > 0
      ) {
        setGain((previous) => ({
          ...next,
          revision: (previous?.revision ?? 0) + 1,
        }));
        if (next.experience > 0) {
          playSound(experienceSound(before.experience, snapshot.experience));
        }
      } else if (next.experience < 0 || snapshot.checkOffs < before.checkOffs) {
        setGain(undefined);
      }
    },
    [],
  );

  useEffect((): (() => void) | undefined => {
    if (gain === undefined) {
      return undefined;
    }
    const timeout = setTimeout(() => {
      setGain(undefined);
    }, displayMs(gain));
    return (): void => {
      clearTimeout(timeout);
    };
  }, [gain]);

  return (
    <ExperienceContext value={report}>
      {children}
      <div
        aria-label={t("experience.heading")}
        className="pointer-events-none fixed inset-x-1.5 top-trail-feedback z-(--z-notification) flex justify-end sm:inset-x-header-gutter lg:timer-panel-open:end-timer-feedback lg:essay-panel-open:end-essay-feedback"
        role="status"
      >
        {gain !== undefined && (
          <FormStatus
            key={gain.revision}
            announce={false}
            icon="sparkle"
            variant="banner"
          >
            {gain.experience > 0 && (
              <span className="flex items-start gap-0.5 text-experience sm:gap-2">
                <Icon name="sparkle" size="banner" />
                {t("experience.worth", { experience: gain.experience })}
                <MessageEnd />
              </span>
            )}
            {gain.circle !== undefined && (
              <span className="text-experience">
                {t("experience.circleReached", {
                  circle: gain.circle,
                  title: titleOf(gain.circle),
                })}
                <MessageEnd />
              </span>
            )}
            {gain.healing > 0 && (
              <span className="flex items-start gap-0.5 text-heal sm:gap-2">
                <Icon name="heart" size="banner" />
                {t("experience.healthRestored", { health: gain.healing })}
                <MessageEnd />
              </span>
            )}
            {gain.damage.map(({ monster, amount }) => (
              <span
                className="inline-flex items-center gap-1 text-health"
                key={monster.id}
              >
                <MonsterArt
                  variant="feedback"
                  label={monster.name}
                  monster={monster}
                />
                {t("experience.damageDealt", { damage: amount })}
                <MessageEnd />
              </span>
            ))}
            {gain.slain.map((monster) => (
              <span
                className="inline-flex items-center gap-1 text-experience"
                key={monster.id}
              >
                <MonsterArt variant="feedback" monster={monster} />
                {t("experience.slew", { monster: monster.name })}
                <MessageEnd />
              </span>
            ))}
          </FormStatus>
        )}
      </div>
    </ExperienceContext>
  );
}

function ReportExperienceTotal({
  snapshot,
}: {
  readonly snapshot?: ExperienceSnapshot;
}): null {
  const report = use(ExperienceContext);
  useEffect(() => {
    report?.(snapshot);
  }, [report, snapshot]);
  return null;
}

export { ExperienceFeedback, ReportExperienceTotal };
