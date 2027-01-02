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
import type {
  FeedbackTotals,
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/features/health/feedback-totals.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { FormStatus } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { goldSound, playSound } from "@/web/features/sounds/sound-effects.ts";

interface GainSnapshot extends FeedbackTotals {
  readonly user: UserId;
}

interface Gain {
  readonly gold: number;
  readonly damage: readonly MonsterDamage[];
  readonly slain: readonly MonsterSlayings["monster"][];
}

interface ShownGain extends Gain {
  readonly revision: number;
}

const FIRST_MESSAGE_MS = 2500;
const FURTHER_MESSAGE_MS = 1500;
const BIG_NEWS_MS = 2000;
const GainContext = createContext<((snapshot: GainSnapshot | undefined) => void) | undefined>(
  undefined,
);
GainContext.displayName = "Gain";

function MessageEnd(): JSX.Element {
  const t = useTranslations();
  return <span className="sr-only">{t("gains.messageEnd")}</span>;
}

function damageSince(
  before: readonly MonsterDamage[],
  after: readonly MonsterDamage[],
): readonly MonsterDamage[] {
  const previous = new Map(before.map(({ monster, amount }) => [monster.id, amount]));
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
  const previous = new Map(before.map(({ monster, count }) => [monster.id, count]));
  return after.flatMap(({ monster, count }) => {
    if (count > (previous.get(monster.id) ?? 0)) {
      return [monster];
    }
    return [];
  });
}

function gainBetween(before: FeedbackTotals, after: FeedbackTotals): Gain {
  const slain = slainSince(before.slain, after.slain);
  const hasActed = after.checkOffs > before.checkOffs || after.wordSaves > before.wordSaves;
  let gold = 0;
  let damage: readonly MonsterDamage[] = [];
  // A companion can land the last hit, so a prize doesn't need the reader's own work.
  if (hasActed || slain.length > 0) {
    gold = Math.max(0, after.goldEarned - before.goldEarned);
  }
  if (hasActed) {
    damage = damageSince(before.damage, after.damage);
  }
  return { gold, damage, slain };
}

function displayMs({ gold, damage, slain }: Gain): number {
  const messages = (gold > 0 ? 1 : 0) + damage.length + slain.length;
  const time = FIRST_MESSAGE_MS + (messages - 1) * FURTHER_MESSAGE_MS;
  return slain.length > 0 ? time + BIG_NEWS_MS : time;
}

function GainFeedback({ children }: { readonly children: ReactNode }): JSX.Element {
  const t = useTranslations();
  const previousRef = useRef<GainSnapshot | undefined>(undefined);
  const [gain, setGain] = useState<ShownGain | undefined>(undefined);
  const report = useCallback((snapshot: GainSnapshot | undefined): void => {
    const before = previousRef.current;
    previousRef.current = snapshot;
    if (snapshot === undefined || before?.user !== snapshot.user) {
      setGain(undefined);
      return;
    }
    const next = gainBetween(before, snapshot);
    if (next.gold > 0 || next.damage.length > 0 || next.slain.length > 0) {
      setGain((previous) => ({
        ...next,
        revision: (previous?.revision ?? 0) + 1,
      }));
      playSound(goldSound(next.gold));
    } else if (snapshot.goldEarned < before.goldEarned || snapshot.checkOffs < before.checkOffs) {
      setGain(undefined);
    }
  }, []);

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
    <GainContext value={report}>
      {children}
      <div
        aria-label={t("gains.heading")}
        className="pointer-events-none sticky top-0 z-(--z-notification) mx-1.5 flex h-0 items-start justify-end *:mt-3 sm:mx-header-gutter"
        role="status"
      >
        {gain !== undefined && (
          <FormStatus key={gain.revision} announce={false} icon="sparkle" variant="banner">
            {gain.gold > 0 && (
              <span className="flex items-start gap-0.5 text-gold sm:gap-2">
                <Icon name="coins" size="banner" />
                {t("gains.goldFound", { gold: gain.gold })}
                <MessageEnd />
              </span>
            )}
            {gain.damage.map(({ monster, amount }) => (
              <span className="inline-flex items-center gap-1 text-health" key={monster.id}>
                <MonsterArt variant="feedback" label={monster.name} monster={monster} />
                {t("gains.damageDealt", { damage: amount })}
                <MessageEnd />
              </span>
            ))}
            {gain.slain.map((monster) => (
              <span className="inline-flex items-center gap-1 text-gold" key={monster.id}>
                <MonsterArt variant="feedback" monster={monster} />
                {t("gains.slew", { monster: monster.name })}
                <MessageEnd />
              </span>
            ))}
          </FormStatus>
        )}
      </div>
    </GainContext>
  );
}

function ReportGains({ snapshot }: { readonly snapshot?: GainSnapshot }): null {
  const report = use(GainContext);
  useEffect(() => {
    report?.(snapshot);
  }, [report, snapshot]);
  return null;
}

export { GainFeedback, ReportGains };
