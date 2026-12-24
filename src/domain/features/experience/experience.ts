import { z } from "zod";
import { EVENTS } from "@/constants/features/experience/experience.ts";

const EVENT_KIND = z.enum(EVENTS);

type Event = z.infer<typeof EVENT_KIND>;
type RecordedEventKind = Exclude<Event, "slaying">;

type CircleTitle =
  | "Initiate"
  | "Apprentice"
  | "Practitioner"
  | "Expert"
  | "Master"
  | "Pathfinder"
  | "Grand Master"
  | "Legendary"
  | "Transcendent";

// A title and the circle that starts it.
interface CircleTitleStart {
  readonly circle: number;
  readonly title: CircleTitle;
}

type EventCounts = Readonly<Record<Event, number>>;

// Where a user stands: their counts in each event, their experience, their
// circle, and the experience that it and the next circle start at.
interface Experience {
  readonly counts: EventCounts;
  readonly experience: number;
  readonly circle: number;
  readonly circleStart: number;
  readonly nextCircleStart: number;
}

export type {
  CircleTitle,
  CircleTitleStart,
  Event,
  EventCounts,
  Experience,
  RecordedEventKind,
};
export { EVENT_KIND };
