import { type ComponentProps, createElement } from "react";
import type { PinTable } from "@/client/shared/ui/pin-table.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

// The rows that the pin table and the pinned tiles stories share.
const PIN_ROWS: ComponentProps<typeof PinTable<string>>["rows"] = [
  {
    id: "tasks",
    name: "Tasks",
    glyph: createElement(Icon, { name: "list-task" }),
    type: "Tasks",
    href: "/grimoires",
    shows: "Open tasks",
    size: "4 tasks",
  },
  {
    id: "tallies",
    name: "Exercise",
    glyph: createElement(Icon, { name: "list-tally" }),
    type: "Tallies",
    size: "3 tasks",
  },
  {
    id: "reading",
    name: "Reading",
    glyph: createElement(Icon, { name: "list-zotero-collection" }),
    type: "Zotero List",
    href: "/grimoires",
    size: "2 references",
  },
];

export { PIN_ROWS };
