import type { JSX } from "react";
import {
  type Bestiary,
  type BestiaryRecord,
  type BestiaryRow,
  MASTERY_SLAYINGS,
} from "@/shared/domain/fights/bestiary.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";
import {
  MonsterDetails,
  UnlockCircle,
} from "@/shared/presentation/fights/monster-details.tsx";
import { Heading, TextLink } from "@/shared/presentation/ui/typography.tsx";

const SLAYING_DATE = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function LatestSlaying({
  slayings: { date },
}: {
  readonly slayings: BestiaryRecord;
}): JSX.Element {
  return (
    <p className="text-muted">
      {PROFILE_COPY.latestSlaying}
      <time dateTime={date}>{SLAYING_DATE.format(new Date(date))}</time>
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
      className="grid grid-cols-1 items-center gap-x-4 gap-y-1.5 border-line/45 border-t p-2.5 text-foreground data-[locked=true]:bg-bestiary-locked data-[locked=true]:text-muted sm:grid-cols-bestiary"
      data-locked={locked}
    >
      <MonsterDetails monster={monster} />
      <div className="wrap-anywhere text-sm sm:text-end">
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
  const mastered = value === MASTERY_SLAYINGS;
  let label: string = PROFILE_COPY.mastery;
  if (mastered) {
    label = PROFILE_COPY.mastered;
  }
  return (
    <div className="group/mastery mt-2" data-mastered={mastered}>
      <div className="mb-1 flex flex-wrap justify-between gap-x-2 text-muted text-xs tabular-nums group-data-[mastered=true]/mastery:font-bold group-data-[mastered=true]/mastery:text-primary">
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
    <section
      aria-label={PROFILE_COPY.bestiary}
      className="flex min-w-0 flex-col gap-2 [&_[data-text-link]]:py-1"
    >
      <Heading className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-bold">
        <span>{PROFILE_COPY.bestiary}</span>
        <span className="text-sm tabular-nums">
          {PROFILE_COPY.monstersSlain(total)}
        </span>
      </Heading>
      {total === 0 && (
        <p>
          {PROFILE_COPY.startFightOn}{" "}
          <TextLink href="/badlands">{FIGHTS_COPY.badlands}</TextLink>{" "}
          {PROFILE_COPY.chooseFight(FIGHTS_COPY.fight)}
        </p>
      )}
      <ul>
        {rows.map((row) => (
          <MonsterRow key={row.monster.id} row={row} />
        ))}
      </ul>
    </section>
  );
}

export { BestiaryCard };
