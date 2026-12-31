"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { startSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import type { SkirmishMonster } from "@/domain/features/fights/monsters.ts";
import { BADLANDS_PATH } from "@/shared/constants/routes.ts";
import {
  IDLE_ROUNDS,
  SHORTEST_SKIRMISH_WORK_MINUTES,
  SKIRMISH_DURATIONS,
} from "@/shared/constants/skirmishes.ts";
import type { BadlandsView } from "@/shared/features/fights/badlands-view.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { NativeSelectField } from "@/web/base/field.tsx";
import { NoHealthNotice } from "@/web/features/fights/no-health-notice.tsx";
import { CurrentSkirmish } from "@/web/features/skirmishes/current-skirmish.tsx";
import { NicknameForm } from "@/web/features/skirmishes/nickname-form.tsx";
import { SkirmishPoster } from "@/web/features/skirmishes/skirmish-poster.tsx";
import { useTimerDurationFields } from "@/web/features/timer/use-timer-duration-fields.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

function SkirmishMonsterStats({ monster }: { readonly monster: SkirmishMonster }): JSX.Element {
  const t = useTranslations();
  const stats = [
    [t("skirmish.suggestedFighters"), formatCount(monster.skirmish.suggestedFighters)],
    [t("fights.hitPointsLabel"), formatCount(monster.hitPoints)],
    [t("fights.weakAgainstLabel"), t(`fights.weaknesses.${monster.weakness}`)],
    [
      t("fights.attackLabel"),
      t("fights.attackRules.skirmish", { damage: monster.skirmish.attack }),
    ],
    [t("fights.prizeLabel"), t("fights.prizeEach", { ...monster.prize })],
  ] as const;
  return (
    <dl className="grid grid-cols-fight-stats gap-x-3.5 gap-y-0.5">
      {stats.map(([label, value]) => (
        <div className="col-span-full grid grid-cols-subgrid" key={label}>
          <dt className="text-end font-semibold opacity-85">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function StartForm({ monster }: { readonly monster: SkirmishMonster }): JSX.Element {
  const t = useTranslations();
  const { durations, work, rest } = useTimerDurationFields(
    SKIRMISH_DURATIONS,
    SHORTEST_SKIRMISH_WORK_MINUTES,
  );
  return (
    <NicknameForm
      failed={t("skirmish.startFailed")}
      send={(nickname) => startSkirmishAction({ monster: monster.id, nickname, ...durations })}
      submitLabel={t("skirmish.start")}
    >
      <div className="grid grid-cols-2 gap-3">
        <NativeSelectField {...work} />
        <NativeSelectField {...rest} />
      </div>
    </NicknameForm>
  );
}

function StartSkirmish({
  monster,
  view: { skirmish, needsHealing },
}: {
  readonly monster: SkirmishMonster;
  readonly view: Pick<BadlandsView, "skirmish" | "needsHealing">;
}): JSX.Element {
  const t = useTranslations();
  const { name } = monster;
  return (
    <SkirmishPoster
      monster={monster}
      about={
        <>
          <SkirmishMonsterStats monster={monster} />
          <Link href={BADLANDS_PATH} {...buttonAppearance({ variant: "secondary" })}>
            {t("skirmish.chooseMonster")}
          </Link>
        </>
      }
      heading={t("skirmish.startHeading")}
      facts={[
        {
          icon: "invite-person",
          title: t("skirmish.facts.invite.title"),
          text: t("skirmish.facts.invite.text"),
        },
        {
          icon: "hourglass",
          title: t("skirmish.facts.timer.title"),
          text: t("skirmish.facts.timer.text", { monster: name }),
        },
        {
          icon: "swords",
          title: t("skirmish.facts.tasks.title"),
          text: t("skirmish.facts.tasks.text", { monster: name }),
        },
        {
          icon: "crown",
          title: t("skirmish.facts.end.title"),
          text: t("skirmish.facts.end.text", { monster: name, rounds: IDLE_ROUNDS }),
        },
      ]}
    >
      {needsHealing && <NoHealthNotice />}
      {skirmish === undefined ? (
        <StartForm monster={monster} />
      ) : (
        <CurrentSkirmish skirmish={skirmish} />
      )}
    </SkirmishPoster>
  );
}

export { StartSkirmish };
