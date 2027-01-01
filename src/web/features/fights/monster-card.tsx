import { useTranslations } from "next-intl";
import type { ComponentProps, JSX, ReactNode, Ref } from "react";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import { Card, CardBody } from "@/web/base/card.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import {
  FIGHT_HEADING_CLASSES,
  FIGHT_LABEL_CLASSES,
  FIGHT_PORTRAIT_STRETCH_CLASSES,
} from "@/web/features/fights/fight-classes.ts";
import { FightPortrait } from "@/web/features/fights/fight-portrait.tsx";
import { FightHitPoints, FightStatSheet } from "@/web/features/fights/fight-stats.tsx";

const CARD_LAYOUT = "grid h-full grid-cols-row-leading overflow-hidden";

interface MonsterCardProps {
  readonly row: BestiaryRow;
  /** Says that the person is fighting it, and how that goes. */
  readonly fighting: { readonly label: string; readonly hitPointsLeft: number } | undefined;
  readonly headingRef: Ref<HTMLHeadingElement>;
  /** What to do with the monster, attached to its portrait. */
  readonly action: ReactNode;
  readonly highlight?: ReactNode;
  readonly note: Pick<ComponentProps<"p">, "id" | "children"> | undefined;
}

function MonsterCard({
  row: { monster, slayings },
  fighting,
  headingRef,
  action,
  highlight,
  note,
}: MonsterCardProps): JSX.Element {
  const t = useTranslations();
  return (
    <li className="@container min-w-0">
      <Card as="div" className={CARD_LAYOUT} tone={fighting === undefined ? "plain" : "health"}>
        <FightPortrait monster={monster} variant="sheet">
          {action}
        </FightPortrait>
        <CardBody className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h3 className={FIGHT_HEADING_CLASSES} ref={headingRef} tabIndex={-1}>
              {monster.name}
            </h3>
            <p className="rounded-full border border-line bg-background px-2 text-xs leading-4.5 font-semibold text-foreground">
              {t("fights.slain", { count: slayings })}
            </p>
          </div>
          <p className={FIGHT_LABEL_CLASSES}>
            {fighting?.label ?? t("health.circle", { circle: monster.circle })}
          </p>
          {highlight}
          {fighting !== undefined && (
            <div className="mt-2">
              <FightHitPoints hitPointsLeft={fighting.hitPointsLeft} monster={monster} />
            </div>
          )}
          <FightStatSheet hitPoints={fighting === undefined} monster={monster} />
          {note !== undefined && <p {...note} className="mt-auto pt-3 text-sm text-muted" />}
        </CardBody>
      </Card>
    </li>
  );
}

function LockedCard({ circle }: { readonly circle: number }): JSX.Element {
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
          <h3 className={mergeClasses(FIGHT_HEADING_CLASSES, "text-muted")}>
            {t("fights.locked")}
          </h3>
          <p className={FIGHT_LABEL_CLASSES}>{t("health.circle", { circle })}</p>
        </CardBody>
      </Card>
    </li>
  );
}

export { LockedCard, MonsterCard };
