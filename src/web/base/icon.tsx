import {
  ArchiveRestore,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChessKnight,
  Coins,
  Crown,
  Eye,
  LockKeyhole,
  Minus,
  Pencil,
  Repeat,
  Scale,
  ScrollText,
  Settings,
  Shovel,
  Split,
  UserPlus,
} from "lucide-react";
import type { JSX } from "react";
import { mergeClasses } from "@/web/base/merge-classes.ts";

interface IconPaths {
  readonly stroke: string;
  readonly filled?: boolean;
  readonly viewBox?: string;
}

const ICON_PATHS = {
  alert: {
    stroke: "M8 1.75a6.25 6.25 0 1 1 0 12.5 6.25 6.25 0 0 1 0-12.5zM8 4.75v3.75M8 11.25v.01",
  },
  grip: {
    stroke: "M5.5 3h.01M10.5 3h.01M5.5 8h.01M10.5 8h.01M5.5 13h.01M10.5 13h.01",
  },
  goal: {
    stroke:
      "M8 1.75a6.25 6.25 0 1 1 0 12.5 6.25 6.25 0 0 1 0-12.5zM8 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM8 8h.01",
  },
  chart: { stroke: "M2 14h12M4 11.5V8M8 11.5V3M12 11.5V6" },
  check: { stroke: "M3 8l3 3 7-7" },
  filter: { stroke: "M2.5 3h11L9.25 8.25v4.25l-2.5 1.25v-5.5z" },
  "move-task": { stroke: "M2.5 8h8M8 5l3 3-3 3M13.5 2.5v11" },
  "chevron-up": { stroke: "m4 10 4-4 4 4" },
  "chevron-down": { stroke: "m4 6 4 4 4-4" },
  "chevron-right": { stroke: "m6 4 4 4-4 4" },
  "chevron-left": { stroke: "m10 4-4 4 4 4" },
  close: { stroke: "M4 4l8 8M12 4l-8 8" },
  sidebar: { stroke: "M2 2.5h12v11H2zM10 2.5v11" },
  menu: { stroke: "M2.5 4h11M2.5 8h11M2.5 12h11" },
  more: { stroke: "M3 8h.01M8 8h.01M13 8h.01" },
  sparkle: {
    stroke: "M8 2c.5 3 1.5 4.5 5 6-3.5 1.5-4.5 3-5 6-.5-3-1.5-4.5-5-6 3.5-1.5 4.5-3 5-6z",
  },
  heart: {
    stroke:
      "M8 13.5S2.5 10.2 2.5 6.4A2.9 2.9 0 0 1 8 5a2.9 2.9 0 0 1 5.5 1.4C13.5 10.2 8 13.5 8 13.5z",
  },
  hourglass: {
    stroke: "M4 2h8M4 14h8M5 2v2c0 2 3 3 3 4s-3 2-3 4v2m6-12v2c0 2-3 3-3 4s3 2 3 4v2",
  },
  plus: { stroke: "M8 3v10M3 8h10" },
  minus: { stroke: "M3 8h10" },
  link: {
    stroke:
      "M6.75 9.25a2.5 2.5 0 0 0 3.5 0l2.5-2.5a2.5 2.5 0 0 0-3.5-3.5l-.75.75M9.25 6.75a2.5 2.5 0 0 0-3.5 0l-2.5 2.5a2.5 2.5 0 0 0 3.5 3.5l.75-.75",
  },
  screen: { stroke: "M2 3h12v8H2zM5.5 13.5h5M8 11v2.5" },
  "list-task": { stroke: "M2.5 2.5h11v11h-11zM5 8l2 2 4-4" },
  "list-tally": {
    stroke: "M3.5 3v10M6.25 3v10M9 3v10M11.75 3v10M2 10.5l11.5-5.5",
  },
  section: {
    stroke: "M11 4C9 1 4 3 5 6c.5 1.5 4 2 5 3s1 2-1 3m-4 0c2 3 7 1 6-2-.5-1.5-4-2-5-3S5 5 7 4",
  },
  "list-essay": { stroke: "M10 3H6a3 3 0 0 0 0 6h1m0-6v10m3-10v10m0-10h3" },
  "list-zotero-collection": {
    stroke: "M3 2.5h7.5L13 5v8.5H3zM5.5 6.5h5M5.5 9h5M5.5 11.5h3",
  },
  pin: {
    stroke: "M5.5 1.75h5l-.75 1.25v3.25L12 8.75V10H4V8.75l2.25-2.5V3zM8 10v4.25",
  },
  pinned: {
    stroke: "M5.5 1.75h5l-.75 1.25v3.25L12 8.75V10H4V8.75l2.25-2.5V3zM8 10v4.25",
    filled: true,
  },
  search: {
    stroke: "M7 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM10.5 10.5l3 3",
  },
  people: {
    stroke:
      "M6 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM2.5 13c0-2 1.5-3.5 3.5-3.5S9.5 11 9.5 13M11 7.5a1.6 1.6 0 1 0 0-3.2M11.5 9.6c1.3.3 2 1.5 2 3.4",
  },
  snooze: {
    stroke: "M1.25 11.75h2.5l-2.5 3h2.5M5.5 6.75h3l-3 3.5h3M10.5 1.25h4.25l-4.25 4.5h4.25",
  },
  unsnooze: {
    stroke:
      "M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21zM4.6 4.6l14.8 14.8M6 13.25h3.75l-3.75 4.25h3.75M13.75 5.75h4l-4 4.5h4",
    viewBox: "0 0 24 24",
  },
  trash: { stroke: "M2.5 4h11M6 4V2.5h4V4M4 4l.75 9.5h6.5L12 4" },
  swords: {
    stroke:
      "M3 2.5l8 8M9.5 12 12 9.5M11.25 11.25l2.25 2.25M13 2.5l-8 8M4 9.5 6.5 12M4.75 11.25 2.5 13.5",
  },
} as const;

const LUCIDE_ICONS = {
  "list-habit": Repeat,
  "arrow-down": ArrowDown,
  "arrow-right": ArrowRight,
  "arrow-up": ArrowUp,
  lock: LockKeyhole,
  bury: Shovel,
  unbury: ArchiveRestore,
  pencil: Pencil,
  coins: Coins,
  crown: Crown,
  eye: Eye,
  minus: Minus,
  scroll: ScrollText,
  "invite-person": UserPlus,
  repeat: Repeat,
  "chess-knight": ChessKnight,
  scale: Scale,
  settings: Settings,
  split: Split,
} as const;

type LucideIconName = keyof typeof LUCIDE_ICONS;

function isLucideIcon(name: IconName): name is LucideIconName {
  return Object.hasOwn(LUCIDE_ICONS, name);
}

type IconName = keyof typeof ICON_PATHS | keyof typeof LUCIDE_ICONS;

const ICON_SIZES = {
  text: "size-4 in-button-icon:size-4.5",
  heading: "size-5",
  banner: "size-3 sm:size-4",
  panel: "size-7",
  choice: "size-6",
};

const ICON_TONES = {
  inherit: "",
  primary: "text-primary",
  muted: "text-muted",
  line: "text-line",
  health: "text-health",
  heal: "text-heal",
  experience: "text-experience",
};

function Icon({
  name,
  className = "",
  line = "text",
  size = "text",
  tone = "inherit",
}: {
  readonly name: IconName;
  readonly className?: string;
  readonly line?: "text" | "glyph";
  readonly size?: keyof typeof ICON_SIZES;
  readonly tone?: keyof typeof ICON_TONES;
}): JSX.Element {
  const glyph = ICON_SIZES[size];
  let drawing: JSX.Element;
  if (isLucideIcon(name)) {
    const LucideIcon = LUCIDE_ICONS[name];
    drawing = <LucideIcon aria-hidden="true" className={glyph} focusable="false" />;
  } else {
    const paths: IconPaths = ICON_PATHS[name];
    const fill = paths.filled === true ? "currentColor" : "none";
    drawing = (
      <svg
        aria-hidden="true"
        className={glyph}
        fill={fill}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        viewBox={paths.viewBox ?? "0 0 16 16"}
      >
        <path d={paths.stroke} />
      </svg>
    );
  }
  return (
    <span
      className={mergeClasses(
        "icon flex shrink-0 items-center",
        line === "text" && "h-lh",
        ICON_TONES[tone],
        className,
      )}
      data-icon=""
    >
      {drawing}
    </span>
  );
}

export { Icon };
