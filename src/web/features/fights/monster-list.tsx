import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import { canHit } from "@/rules/features/fights/monsters.ts";
import type { FightMode } from "@/shared/constants/fights.ts";
import { STORE_PATH } from "@/shared/constants/routes.ts";
import type { FightChoicesView } from "@/shared/features/fights/fight-choices-view.ts";
import { startFightPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Notice } from "@/web/base/form-message.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading, TextLink } from "@/web/base/typography.tsx";
import { FightObstacleNotice } from "@/web/features/fights/fight-obstacle-notice.tsx";
import { MonsterArtCredit } from "@/web/features/fights/monster-art-credit.tsx";
import { LockedCard, MonsterCard } from "@/web/features/fights/monster-card.tsx";

interface MonsterListProps {
  readonly mode: FightMode;
  readonly view: FightChoicesView;
}

function ChoiceCard({
  row,
  mode,
  view: { obstacle, work },
}: MonsterListProps & { readonly row: BestiaryRow }): JSX.Element {
  const t = useTranslations();
  const { monster } = row;
  const isHurtByWork = canHit(monster, work);
  return (
    <MonsterCard
      row={row}
      mode={mode}
      note={
        isHurtByWork
          ? undefined
          : t(`fights.requiredWork.${monster.weakness}`, { monster: monster.name })
      }
      action={
        isHurtByWork &&
        obstacle === undefined && (
          <Link
            href={startFightPath(mode, monster.id)}
            {...buttonAppearance({
              attached: true,
              variant: "secondary",
              label: t("fights.fightMonster", { monster: monster.name }),
            })}
          >
            {t("fights.fight")}
          </Link>
        )
      }
    />
  );
}

/** Every monster, with those that the reader has no lure for at the end. */
function MonsterList({ mode, view }: MonsterListProps): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  return (
    <PageWorkspace>
      {view.obstacle !== undefined && <FightObstacleNotice obstacle={view.obstacle} />}
      {view.monsters.length === 0 && (
        <Notice>
          {t.rich("fights.firstLure", {
            link: (text) => <TextLink href={STORE_PATH}>{text}</TextLink>,
          })}
        </Notice>
      )}
      <Stack aria-labelledby={headingId} as="section" className="@container" gap={3}>
        <div>
          <Heading className="text-primary" id={headingId}>
            {t("fights.monstersLabel")}
          </Heading>
          <p className="text-muted">{t(`fights.modes.${mode}.pitch`)}</p>
        </div>
        <ul aria-labelledby={headingId} className="grid grid-cols-fight-monsters gap-4">
          {view.monsters.map((row) => (
            <ChoiceCard key={row.monster.id} mode={mode} row={row} view={view} />
          ))}
          {view.locked.map((monster) => (
            <LockedCard key={monster.id} monster={monster} />
          ))}
        </ul>
      </Stack>
      <MonsterArtCredit />
    </PageWorkspace>
  );
}

export { MonsterList };
