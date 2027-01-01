"use client";

import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { joinSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { Translate } from "@/i18n/translate.ts";
import { checkOffDamage, wordDamage } from "@/rules/features/fights/monsters.ts";
import { fightMode, type SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Notice } from "@/web/base/form-message.tsx";
import { attackRules } from "@/web/features/fights/attack-rules.ts";
import { NoHealthNotice } from "@/web/features/fights/no-health-notice.tsx";
import { NicknameForm } from "@/web/features/skirmishes/nickname-form.tsx";
import type { SkirmishFact } from "@/web/features/skirmishes/skirmish-facts.tsx";
import { SkirmishPoster } from "@/web/features/skirmishes/skirmish-poster.tsx";
import { useOwnSkirmish, useSkirmishRound } from "@/web/features/skirmishes/use-live-skirmish.ts";
import { formatRemaining } from "@/web/features/timer/countdown.ts";

/** What stands between the reader and the skirmish. */
type Entry =
  | { readonly kind: "signed-out"; readonly signIn: Route }
  | { readonly kind: "signed-in"; readonly needsHealing: boolean };

function JoinForm({
  view: { code, isOpen },
  entry,
}: {
  readonly view: SkirmishView;
  readonly entry: Entry;
}): JSX.Element {
  const t = useTranslations();
  if (!isOpen) {
    return <Notice>{t("skirmish.closed")}</Notice>;
  }
  if (entry.kind === "signed-out") {
    return (
      <>
        <p>{t("skirmish.needsAccount")}</p>
        <Link href={entry.signIn} {...buttonAppearance({})}>
          {t("login.title")}
        </Link>
      </>
    );
  }
  return (
    <>
      {entry.needsHealing && <NoHealthNotice />}
      <NicknameForm
        failed={t("skirmish.joinFailed")}
        send={(nickname) => joinSkirmishAction({ code, nickname })}
        submitLabel={t("skirmish.join")}
      />
    </>
  );
}

function JoinCode({ children }: { readonly children: ReactNode }): JSX.Element {
  return <strong className="tracking-wider text-experience">{children}</strong>;
}

/** How many new words the page measures an essay monster's damage by. */
const WORDS_MEASURED = 100;

function damageFact(t: Translate, monster: Monster): string {
  const { weakness } = monster;
  return weakness === "essay-words"
    ? t("skirmish.facts.damage.essay-words", {
        words: WORDS_MEASURED,
        damage: wordDamage(monster, WORDS_MEASURED),
      })
    : t(`skirmish.facts.damage.${weakness}`, { damage: checkOffDamage(monster, "daily") });
}

function joinFacts(t: Translate, view: SkirmishView): readonly SkirmishFact[] {
  const { monster } = view;
  const mode = fightMode(view);
  return [
    {
      icon: "swords",
      title: t("skirmish.facts.damage.title"),
      text: damageFact(t, monster),
    },
    mode === "live"
      ? {
          icon: "hourglass",
          title: t("skirmish.facts.attack.title", { monster: monster.name }),
          text: t("skirmish.facts.attack.text", { attack: monster.attack }),
        }
      : {
          icon: "hourglass",
          title: t("skirmish.facts.midnight.title", { monster: monster.name }),
          text: attackRules(t, monster, mode)
            .map((rule) => `${rule}.`)
            .join(" "),
        },
    {
      icon: "heart",
      title: t("skirmish.facts.death.title"),
      text: t("skirmish.facts.death.text"),
    },
    {
      icon: "eye",
      title: t("skirmish.facts.privacy.title"),
      text: t(`skirmish.facts.privacy.${mode}`),
    },
  ];
}

function JoinSkirmish({
  initial,
  entry,
}: {
  readonly initial: SkirmishView;
  readonly entry: Entry;
}): JSX.Element {
  const t = useTranslations();
  const view = useOwnSkirmish(initial);
  const time = useSkirmishRound(view);
  const { monster, host, hitPointsLeft, fighters, code } = view;
  return (
    <SkirmishPoster
      monster={monster}
      about={
        <p className="text-center">
          {t("skirmish.strength", {
            left: hitPointsLeft,
            total: monster.hitPoints,
            count: fighters.length,
          })}
        </p>
      }
      heading={
        host === undefined
          ? t("skirmish.joinHeading")
          : t("skirmish.invitedBy", { host: host.nickname })
      }
      facts={joinFacts(t, view)}
    >
      <p className="min-h-lh">
        {time !== undefined &&
          t("skirmish.underWay", {
            round: time.round,
            phase: time.kind,
            time: formatRemaining(time.remainingMs),
          })}
      </p>
      <JoinForm entry={entry} view={view} />
      <p className="text-muted">
        {t.rich("skirmish.codeIs", {
          code,
          strong: (chunks) => <JoinCode>{chunks}</JoinCode>,
        })}
      </p>
    </SkirmishPoster>
  );
}

export { JoinSkirmish };
