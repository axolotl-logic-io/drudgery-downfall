import type { JSX } from "react";
import { FolioSection } from "@/components/base/folio-section.tsx";
import { formatTime } from "@/components/base/time-format.ts";
import { Heading, TextLink } from "@/components/base/typography.tsx";
import {
  MonsterDetails,
  UnlockCircle,
} from "@/components/features/fights/monster-details.tsx";
import { BADLANDS_PATH } from "@/constants/shared/routes.ts";
import { PROFILE_COPY } from "@/copy/features/accounts/profile.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { MASTERY_SLAYINGS } from "@/data/features/fights/monsters.ts";
import type {
  Bestiary,
  BestiaryRecord,
  BestiaryRow,
} from "@/domain/features/fights/bestiary.ts";

function LatestSlaying({
  slayings: { date },
}: {
  readonly slayings: BestiaryRecord;
}): JSX.Element {
  return (
    <p className="text-muted">
      {PROFILE_COPY.latestSlaying}
      <time dateTime={date}>{formatTime(new Date(date), "day", "UTC")}</time>
      {PROFILE_COPY.slayingPlace}
      {HOME_COPY.heading}
    </p>
  );
}

function MonsterRow({
  row: { locked, mastery, monster, slayings },
}: {
  readonly row: BestiaryRow;
}): JSX.Element {
  return (
    <li
      className="grid grid-cols-1 items-center gap-x-4 gap-y-1.5 border-t border-line-row p-2.5 text-foreground data-[locked=true]:bg-bestiary-locked data-[locked=true]:text-muted sm:grid-cols-bestiary"
      data-locked={locked}
    >
      <MonsterDetails monster={monster} />
      <div className="text-sm wrap-anywhere sm:text-end">
        <p className="font-heading font-semibold">
          {PROFILE_COPY.slain(slayings?.count ?? 0)}
        </p>
        {slayings !== undefined && <LatestSlaying slayings={slayings} />}
        {slayings === undefined && locked && (
          <UnlockCircle circle={monster.circle} />
        )}
        {mastery !== undefined && (
          <MasteryMeter value={mastery} monster={monster.name} />
        )}
      </div>
    </li>
  );
}

function MasteryMeter({
  value,
  monster,
}: {
  readonly value: number;
  readonly monster: string;
}): JSX.Element {
  const isMastered = value === MASTERY_SLAYINGS;
  const label: string = isMastered
    ? PROFILE_COPY.mastered
    : PROFILE_COPY.mastery;
  return (
    <div className="group/mastery mt-2" data-mastered={isMastered}>
      <div className="mb-1 flex flex-wrap justify-between gap-x-2 text-xs text-muted tabular-nums group-data-[mastered=true]/mastery:font-bold group-data-[mastered=true]/mastery:text-primary">
        <span>{label}</span>
        <span>{PROFILE_COPY.masteryProgress(value, MASTERY_SLAYINGS)}</span>
      </div>
      <meter
        className="outline outline-line"
        aria-label={PROFILE_COPY.masteryMeter(monster)}
        min={0}
        max={MASTERY_SLAYINGS}
        value={value}
      />
    </div>
  );
}

function BestiaryCard({
  bestiary: { total, rows },
}: {
  readonly bestiary: Bestiary;
}): JSX.Element {
  return (
    <FolioSection aria-label={PROFILE_COPY.bestiary}>
      <Heading>
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span>{PROFILE_COPY.bestiary}</span>
          <span className="text-sm tabular-nums">
            {PROFILE_COPY.monstersSlain(total)}
          </span>
        </span>
      </Heading>
      {total === 0 && (
        <p className="[&_[data-text-link]]:py-1">
          {PROFILE_COPY.startFightOn}{" "}
          <TextLink href={BADLANDS_PATH}>{FIGHTS_COPY.badlands}</TextLink>{" "}
          {PROFILE_COPY.chooseFight(FIGHTS_COPY.fight)}
        </p>
      )}
      <ul>
        {rows.map((row) => (
          <MonsterRow key={row.monster.id} row={row} />
        ))}
      </ul>
    </FolioSection>
  );
}

export { BestiaryCard };
