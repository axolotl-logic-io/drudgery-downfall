"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { startSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { Translate } from "@/i18n/translate.ts";
import { canHit } from "@/rules/features/fights/monsters.ts";
import { FIGHT_RESTING_DAYS, type FightMode } from "@/shared/constants/fights.ts";
import {
  IDLE_ROUNDS,
  SHORTEST_SKIRMISH_WORK_MINUTES,
  SKIRMISH_DURATIONS,
} from "@/shared/constants/skirmishes.ts";
import type { FightChoicesView } from "@/shared/features/fights/fight-choices-view.ts";
import { fightModePath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { NativeSelectField } from "@/web/base/field.tsx";
import { Notice } from "@/web/base/form-message.tsx";
import { attackRules } from "@/web/features/fights/attack-rules.ts";
import { FightObstacleNotice } from "@/web/features/fights/fight-obstacle-notice.tsx";
import { EnterFightForm } from "@/web/features/skirmishes/enter-fight-form.tsx";
import type { SkirmishFact } from "@/web/features/skirmishes/skirmish-facts.tsx";
import { SkirmishPoster } from "@/web/features/skirmishes/skirmish-poster.tsx";
import { useTimerDurationFields } from "@/web/features/timer/use-timer-duration-fields.ts";
import { formatCount } from "@/web/shared/utils/count.ts";

interface StartSkirmishProps {
  readonly mode: FightMode;
  readonly monster: Monster;
}

function SkirmishMonsterStats({ mode, monster }: StartSkirmishProps): JSX.Element {
  const t = useTranslations();
  const stats = [
    [t("fights.hitPointsLabel"), [formatCount(monster.hitPoints)]],
    [t("fights.weakAgainstLabel"), [t(`fights.weaknesses.${monster.weakness}`)]],
    [t("fights.attackLabel"), attackRules(t, monster, mode)],
    [t("fights.prizeLabel"), [t("fights.prizeEach", { gold: monster.prize })]],
  ] as const;
  return (
    <dl className="grid grid-cols-fight-stats gap-x-3.5 gap-y-0.5">
      {stats.map(([label, values]) => (
        <div className="col-span-full grid grid-cols-subgrid" key={label}>
          <dt className="text-end font-semibold opacity-85">{label}</dt>
          <dd>
            {values.map((value) => (
              <p key={value}>{value}</p>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function LiveStartForm({ monster }: Pick<StartSkirmishProps, "monster">): JSX.Element {
  const t = useTranslations();
  const { durations, work, rest } = useTimerDurationFields(
    SKIRMISH_DURATIONS,
    SHORTEST_SKIRMISH_WORK_MINUTES,
  );
  return (
    <EnterFightForm
      failed={t("skirmish.startFailed")}
      send={() => startSkirmishAction({ mode: "live", monster: monster.id, ...durations })}
      submitLabel={t("skirmish.start")}
    >
      <div className="grid grid-cols-2 gap-3">
        <NativeSelectField {...work} />
        <NativeSelectField {...rest} />
      </div>
    </EnterFightForm>
  );
}

function CorrespondenceStartForm({ monster }: Pick<StartSkirmishProps, "monster">): JSX.Element {
  const t = useTranslations();
  return (
    <EnterFightForm
      failed={t("skirmish.startFailed")}
      send={() => startSkirmishAction({ mode: "correspondence", monster: monster.id })}
      submitLabel={t("skirmish.start")}
    />
  );
}

function startFacts(t: Translate, { mode, monster }: StartSkirmishProps): readonly SkirmishFact[] {
  const { name } = monster;
  return [
    {
      icon: "invite-person",
      title: t("skirmish.facts.invite.title"),
      text: t("skirmish.facts.invite.text"),
    },
    mode === "live"
      ? {
          icon: "hourglass",
          title: t("skirmish.facts.timer.title"),
          text: t("skirmish.facts.timer.text", { monster: name }),
        }
      : {
          icon: "hourglass",
          title: t("skirmish.facts.midnight.title", { monster: name }),
          text: t("skirmish.facts.midnight.text", { days: FIGHT_RESTING_DAYS }),
        },
    {
      icon: "crown",
      title: t("skirmish.facts.end.title"),
      text: t(`skirmish.facts.end.${mode}`, { monster: name, rounds: IDLE_ROUNDS }),
    },
  ];
}

function StartSkirmish({
  mode,
  monster,
  view: { obstacle, work },
}: StartSkirmishProps & {
  readonly view: Pick<FightChoicesView, "obstacle" | "work">;
}): JSX.Element {
  const t = useTranslations();
  const Form = mode === "live" ? LiveStartForm : CorrespondenceStartForm;
  return (
    <SkirmishPoster
      monster={monster}
      about={
        <>
          <SkirmishMonsterStats mode={mode} monster={monster} />
          <Link href={fightModePath(mode)} {...buttonAppearance({ variant: "secondary" })}>
            {t("skirmish.chooseMonster")}
          </Link>
        </>
      }
      heading={t("skirmish.startHeading")}
      facts={startFacts(t, { mode, monster })}
    >
      {obstacle !== undefined && <FightObstacleNotice obstacle={obstacle} />}
      {obstacle !== "fighting" && canHit(monster, work) && <Form monster={monster} />}
      {!canHit(monster, work) && (
        <Notice>{t(`fights.requiredWork.${monster.weakness}`, { monster: monster.name })}</Notice>
      )}
    </SkirmishPoster>
  );
}

export { StartSkirmish };
