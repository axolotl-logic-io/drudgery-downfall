import type { JSX } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { EXPERIENCE_COPY } from "@/copy/features/experience/experience.ts";
import { formatCount } from "@/copy/shared/count.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import type {
  Event,
  EventStanding,
  Experience,
} from "@/domain/features/experience/experience.ts";
import { eventsByExperience } from "@/rules/features/experience/experience.ts";

const EVENTS_HEADING_ID = "events-heading";

type IconName = Parameters<typeof Icon>[0]["name"];

const EVENT_KIND_ICONS: Readonly<Record<Event, IconName>> = {
  adding: "plus",
  "checking-off": "check",
  writing: "pencil",
  slaying: "sparkle",
};

// One event: its counts and the experience they're worth, or, before its
// first point, what that point would be worth.
function EventTile({
  standing,
}: {
  readonly standing: EventStanding;
}): JSX.Element {
  const { event, counts, experience } = standing;
  const hint: string =
    counts === 0 && event !== "slaying"
      ? EXPERIENCE_COPY.untried(
          EXPERIENCE_COPY.firstSteps[event],
          EVENT_KIND_WEIGHTS[event],
        )
      : EXPERIENCE_COPY.untriedSlaying;
  return (
    <li
      className="group/event grid grid-cols-event items-center gap-x-3 rounded-box border-2 border-line-row bg-field px-3 py-2.5 data-untried:border-dashed data-untried:border-line-soft data-untried:bg-transparent sm:gap-y-2 sm:p-3.5"
      data-untried={counts === 0 || undefined}
    >
      <span className="col-start-1 row-span-2 row-start-1 grid size-9 place-items-center rounded-full bg-(--hud-ink) text-(color:--hud-gold) group-data-untried/event:border-2 group-data-untried/event:border-dashed group-data-untried/event:border-line group-data-untried/event:bg-transparent group-data-untried/event:text-muted sm:row-span-1">
        <Icon name={EVENT_KIND_ICONS[event]} size="tile" />
      </span>
      <span className="col-start-2 row-span-2 row-start-1 leading-tight font-bold group-data-untried/event:row-span-1 sm:col-span-2 sm:row-span-1 sm:group-data-untried/event:col-span-1">
        {EXPERIENCE_COPY.events[event]}
      </span>{" "}
      <span className="col-start-3 row-start-1 text-end text-sm leading-none text-muted group-data-untried/event:row-span-2 sm:col-span-2 sm:col-start-1 sm:row-start-2 sm:text-start sm:group-data-untried/event:col-span-1 sm:group-data-untried/event:col-start-3 sm:group-data-untried/event:row-span-1 sm:group-data-untried/event:row-start-1 sm:group-data-untried/event:text-end">
        <span className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
          {formatCount(counts)}
        </span>{" "}
        {EXPERIENCE_COPY.eventUnit(counts)}
      </span>{" "}
      {counts === 0 && (
        <span className="col-start-2 row-start-2 text-sm leading-snug text-muted sm:col-span-3 sm:col-start-1">
          {hint}
        </span>
      )}
      {counts > 0 && (
        <span className="col-start-3 row-start-2 self-center justify-self-end rounded-full bg-(--experience-track) px-2 py-0.5 text-xs font-extrabold text-experience">
          {EXPERIENCE_COPY.worth(experience)}
        </span>
      )}
    </li>
  );
}

// The user's events in descending order of experience earned. An untried
// event says what its first point is worth.
function EventTiles({
  experience,
}: {
  readonly experience: Experience;
}): JSX.Element {
  const standings = eventsByExperience(
    experience.counts,
    experience.slayingExperience,
  );
  return (
    <section aria-labelledby={EVENTS_HEADING_ID} className="flex flex-col">
      <Heading id={EVENTS_HEADING_ID}>{EXPERIENCE_COPY.eventsLabel}</Heading>
      <ul className="mt-3 grid gap-3 sm:grid-cols-event-tiles">
        {standings.map((standing) => (
          <EventTile key={standing.event} standing={standing} />
        ))}
      </ul>
    </section>
  );
}

export { EventTiles };
