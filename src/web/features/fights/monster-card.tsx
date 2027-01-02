import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { FightMode } from "@/shared/constants/fights.ts";
import { lurePath } from "@/shared/features/lures/lure-path.ts";
import { Card, CardBody } from "@/web/base/card.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import {
  FIGHT_HEADING_CLASSES,
  FIGHT_LABEL_CLASSES,
  FIGHT_PORTRAIT_STRETCH_CLASSES,
} from "@/web/features/fights/fight-classes.ts";
import { FightPortrait } from "@/web/features/fights/fight-portrait.tsx";
import { FightStatSheet } from "@/web/features/fights/fight-stats.tsx";

const CARD_LAYOUT = "grid h-full grid-cols-row-leading overflow-hidden";

function MonsterCard({
  row: { monster, slayings },
  mode,
  action,
  note,
}: {
  readonly row: BestiaryRow;
  readonly mode: FightMode;
  /** What to do with the monster, attached to its portrait. */
  readonly action: ReactNode;
  readonly note: string | undefined;
}): JSX.Element {
  const t = useTranslations();
  return (
    <li className="@container min-w-0">
      <Card as="div" className={CARD_LAYOUT}>
        <FightPortrait monster={monster}>{action}</FightPortrait>
        <CardBody className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h3 className={FIGHT_HEADING_CLASSES}>{monster.name}</h3>
            <p className="rounded-full border border-line bg-background px-2 text-xs leading-4.5 font-semibold text-foreground">
              {t("fights.slain", { count: slayings })}
            </p>
          </div>
          <FightStatSheet hitPoints={true} mode={mode} monster={monster} />
          {note !== undefined && <p className="mt-auto pt-3 text-sm text-muted">{note}</p>}
        </CardBody>
      </Card>
    </li>
  );
}

/** A monster whose lure the reader hasn't bought, with the way to it in the Store. */
function LockedCard({ monster }: { readonly monster: Monster }): JSX.Element {
  const t = useTranslations();
  return (
    <li className="@container min-w-0">
      <Card as="div" className={CARD_LAYOUT} tone="muted">
        <div
          aria-hidden="true"
          className={mergeClasses(
            "grid place-items-center border-e border-line-soft bg-background",
            FIGHT_PORTRAIT_STRETCH_CLASSES,
          )}
        >
          <Icon line="glyph" name="lock" size="panel" />
        </div>
        <CardBody className="flex flex-col">
          <h3 className={mergeClasses(FIGHT_HEADING_CLASSES, "text-muted")}>{monster.name}</h3>
          <p className={FIGHT_LABEL_CLASSES}>{t("fights.locked")}</p>
          <p>
            {t.rich("fights.unlock", {
              gold: monster.lurePrice,
              lure: t("store.lureNamed", { monster: monster.name }),
              link: (text) => <TextLink href={lurePath(monster.id)}>{text}</TextLink>,
            })}
          </p>
        </CardBody>
      </Card>
    </li>
  );
}

export { LockedCard, MonsterCard };
