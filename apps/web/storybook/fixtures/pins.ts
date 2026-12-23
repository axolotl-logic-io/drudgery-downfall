import { type ComponentProps, createElement } from "react";
import { Icon } from "@/components/base/icon.tsx";
import type { PinTable } from "@/components/features/pins/pin-table.tsx";

// The rows that the pin table and the pinned tiles stories share.
const PIN_ROWS: ComponentProps<typeof PinTable<string>>["rows"] = [
  {
    id: "tasks",
    name: "Tasks",
    glyph: createElement(Icon, { name: "list-task" }),
    type: "Tasks",
    href: "/grimoires",
    shows: "Open tasks",
  },
  {
    id: "tallies",
    name: "Exercise",
    glyph: createElement(Icon, { name: "list-tally" }),
    type: "Tallies",
  },
  {
    id: "reading",
    name: "Reading",
    glyph: createElement(Icon, { name: "list-zotero-collection" }),
    type: "Zotero List",
    href: "/grimoires",
  },
];

export { PIN_ROWS };
