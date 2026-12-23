import type { ComponentProps, JSX, ReactNode } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Heading } from "@/components/base/typography.tsx";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import { BADGE_MASK } from "@/components/features/fights/monster-art-classes.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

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

const STAT_TONES = {
  foreground: "text-foreground",
  health: "text-health",
  muted: "text-muted",
};

// One fact about a monster beside its icon. In a locked monster's row it
// takes the row's colour.
function FightStat({
  icon,
  tone,
  className,
  children,
}: {
  readonly icon: ComponentProps<typeof Icon>["name"];
  readonly tone: keyof typeof STAT_TONES;
  readonly className?: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <span
      className={mergeClasses(
        "inline-flex items-center gap-1 text-xs in-data-locked:text-inherit",
        STAT_TONES[tone],
        className,
      )}
    >
      <Icon name={icon} size="compact" line="glyph" />
      {children}
    </span>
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
        <FightStat icon="swords" key={rule} tone="health">
          {rule}
        </FightStat>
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
      className={mergeClasses(
        "mask-contain mask-center mask-no-repeat supports-[mask:none]:block supports-[mask:none]:bg-current",
        BADGE_MASK[badge],
        className,
      )}
      data-drawing={badge}
      data-testid="monster-badge"
    />
  );
}

function MonsterBadge({ monster }: { readonly monster: Monster }): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="absolute -end-1 -bottom-1 grid size-5 place-items-center rounded-full border border-line bg-surface text-foreground in-data-[small=true]:size-4"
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
  if (FIGHTS_COPY.isWeakToWords(monster)) {
    pointsIcon = "feather";
  }
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5">
      <FightStat className="w-full" icon="crosshair" tone="foreground">
        {FIGHTS_COPY.hitBy(monster)}
      </FightStat>
      <MonsterAttacks monster={monster} />
      <FightStat icon={pointsIcon} tone="health">
        {FIGHTS_COPY.capacity(monster)}
      </FightStat>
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
      className="border-medallion relative block size-13 shrink-0 rounded-full border-line bg-background p-2 text-foreground data-[small=true]:size-8 data-[small=true]:border data-[small=true]:border-line/45 data-[small=true]:p-1.5 data-[small=true]:opacity-50"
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
      <Heading as="h3" size="part">
        {monster.name}
      </Heading>
      <MonsterStats monster={monster} />
    </div>
  );
}

function UnlockCircle({ circle }: { readonly circle: number }): JSX.Element {
  return (
    <FightStat icon="lock" tone="muted">
      {FIGHTS_COPY.circle(circle)}
    </FightStat>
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
