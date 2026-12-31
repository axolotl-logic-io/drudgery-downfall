"use client";

import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { joinSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import { checkOffDamage } from "@/rules/features/fights/monsters.ts";
import type { SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Notice } from "@/web/base/form-message.tsx";
import { NoHealthNotice } from "@/web/features/fights/no-health-notice.tsx";
import { NicknameForm } from "@/web/features/skirmishes/nickname-form.tsx";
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
  const { attack } = monster.skirmish;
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
      facts={[
        {
          icon: "swords",
          title: t("skirmish.facts.damage.title"),
          text: t("skirmish.facts.damage.text", { damage: checkOffDamage(monster, undefined) }),
        },
        {
          icon: "hourglass",
          title: t("skirmish.facts.attack.title", { monster: monster.name }),
          text: t("skirmish.facts.attack.text", { attack }),
        },
        {
          icon: "heart",
          title: t("skirmish.facts.death.title"),
          text: t("skirmish.facts.death.text"),
        },
        {
          icon: "eye",
          title: t("skirmish.facts.privacy.title"),
          text: t("skirmish.facts.privacy.text"),
        },
      ]}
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
