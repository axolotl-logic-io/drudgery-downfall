import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import { FIGHT_MODES, type FightMode } from "@/shared/constants/fights.ts";
import { fightModePath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Card } from "@/web/base/card.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { MonsterArtCredit } from "@/web/features/fights/monster-art-credit.tsx";
import { NoHealthNotice } from "@/web/features/fights/no-health-notice.tsx";
import { FindSkirmish } from "@/web/features/skirmishes/find-skirmish.tsx";
import { SkirmishEndCard, type SkirmishEndProps } from "@/web/features/skirmishes/skirmish-end.tsx";

const MODE_ICONS = { live: "hourglass", correspondence: "scroll" } as const;

function ModeCard({ mode }: { readonly mode: FightMode }): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  return (
    <Card aria-labelledby={headingId} className="flex flex-col items-start gap-3 p-4 sm:p-6">
      <Heading className="flex items-center gap-2 text-primary" id={headingId}>
        <Icon name={MODE_ICONS[mode]} />
        {t(`fights.modes.${mode}.name`)}
      </Heading>
      <p className="flex-1">{t(`fights.modes.${mode}.pitch`)}</p>
      <Link
        href={fightModePath(mode)}
        {...buttonAppearance({ label: t("fights.chooseMonsterFor", { mode }) })}
      >
        {t("fights.chooseMonster")}
      </Link>
    </Card>
  );
}

/** Where someone who isn't in a fight picks how to fight, or joins someone else. */
function FightChoices({
  lastFight,
  needsHealing,
}: {
  readonly lastFight: SkirmishEndProps | undefined;
  readonly needsHealing: boolean;
}): JSX.Element {
  return (
    <PageWorkspace>
      {lastFight !== undefined && <SkirmishEndCard {...lastFight} />}
      {needsHealing && <NoHealthNotice />}
      <div className="grid gap-4 md:grid-cols-2">
        {FIGHT_MODES.map((mode) => (
          <ModeCard key={mode} mode={mode} />
        ))}
      </div>
      <FindSkirmish />
      {lastFight !== undefined && <MonsterArtCredit />}
    </PageWorkspace>
  );
}

export { FightChoices };
