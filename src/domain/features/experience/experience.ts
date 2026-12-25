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

interface CircleTitleStart {
  readonly circle: number;
  readonly title: CircleTitle;
}

type EventCounts = Readonly<Record<Event, number>>;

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
