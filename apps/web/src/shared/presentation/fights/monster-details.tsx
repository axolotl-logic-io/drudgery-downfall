import type { JSX, ReactNode } from "react";
import type { Monster } from "@/shared/domain/fights/monsters.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { FIGHT_STAT_CLASSES } from "@/shared/presentation/fights/fight-classes.ts";
import { MonsterArt } from "@/shared/presentation/fights/monster-art.tsx";
import { BADGE_MASK } from "@/shared/presentation/fights/monster-art-classes.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

function MonsterAttackStat({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <div>
      <dt>{FIGHTS_COPY.attackLabel}</dt>
      <dd>
        {FIGHTS_COPY.attackRules(monster).map((rule) => (
          <p key={rule}>{rule}</p>
        ))}
      </dd>
    </div>
  );
}

function MonsterAttacks({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <>
      {FIGHTS_COPY.attackRules(monster).map((rule) => (
        <span
          className={`${FIGHT_STAT_CLASSES} in-data-locked:text-inherit text-health`}
          key={rule}
        >
          <Icon name="swords" size="compact" line="glyph" />
          {rule}
        </span>
      ))}
    </>
  );
}

function MonsterBadgeDrawing({
  badge,
  className,
}: {
  readonly badge: Monster["badge"];
  readonly className: string;
}): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={`mask-contain mask-center mask-no-repeat supports-[mask:none]:block supports-[mask:none]:bg-current ${BADGE_MASK[badge]} ${className}`}
      data-drawing={badge}
      data-testid="monster-badge"
    />
  );
}

function MonsterBadge({ monster }: { readonly monster: Monster }): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="absolute -end-1 -bottom-1 grid in-data-[small=true]:size-4 size-5 place-items-center rounded-full border border-line bg-surface text-foreground"
    >
      <MonsterBadgeDrawing badge={monster.badge} className="size-3/4" />
    </span>
  );
}

function MonsterStats({
  monster,
  children,
}: {
  readonly monster: Monster;
  readonly children?: ReactNode;
}): JSX.Element {
  let pointsIcon: "heart" | "feather" = "heart";
  if (FIGHTS_COPY.countsWords(monster)) {
    pointsIcon = "feather";
  }
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5">
      <span
        className={`${FIGHT_STAT_CLASSES} w-full in-data-locked:text-inherit text-foreground`}
      >
        <Icon name="crosshair" size="compact" line="glyph" />
        {FIGHTS_COPY.hitBy(monster)}
      </span>
      <MonsterAttacks monster={monster} />
      <span
        className={`${FIGHT_STAT_CLASSES} in-data-locked:text-inherit text-health`}
      >
        <Icon name={pointsIcon} size="compact" line="glyph" />
        {FIGHTS_COPY.capacity(monster)}
      </span>
      {children}
    </div>
  );
}

function MonsterMedallion({
  monster,
  small = false,
  showBadge = true,
}: {
  readonly monster: Monster;
  readonly small?: boolean;
  readonly showBadge?: boolean;
}): JSX.Element {
  return (
    <span
      className="relative block size-13 shrink-0 rounded-full border-line border-medallion bg-background p-2 text-foreground data-[small=true]:size-8 data-[small=true]:border data-[small=true]:border-line/45 data-[small=true]:p-1.5 data-[small=true]:opacity-50"
      data-small={small}
    >
      <MonsterArt monster={monster} />
      {showBadge === true && <MonsterBadge monster={monster} />}
    </span>
  );
}

function MonsterDetails({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <div className="min-w-0">
      <div>
        <h3 className="font-heading font-semibold text-base">{monster.name}</h3>
      </div>
      <MonsterStats monster={monster} />
    </div>
  );
}

function UnlockCircle({ circle }: { readonly circle: number }): JSX.Element {
  return (
    <span
      className={`${FIGHT_STAT_CLASSES} in-data-locked:text-inherit text-muted`}
    >
      <Icon name="lock" size="compact" line="glyph" />
      {FIGHTS_COPY.circle(circle)}
    </span>
  );
}

export {
  MonsterAttackStat,
  MonsterAttacks,
  MonsterBadge,
  MonsterBadgeDrawing,
  MonsterDetails,
  MonsterMedallion,
  UnlockCircle,
};
