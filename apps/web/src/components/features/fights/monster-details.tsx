import type { ComponentProps, JSX, ReactNode } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Heading } from "@/components/base/typography.tsx";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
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
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <span className="border-medallion block size-13 shrink-0 rounded-full border-line bg-background p-2 text-foreground">
      <MonsterArt monster={monster} />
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
  MonsterDetails,
  MonsterMedallion,
  UnlockCircle,
};
