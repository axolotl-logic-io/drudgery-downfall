import type { ComponentProps } from "react";
import type { PinTable } from "@/client/shared/ui/pin-table.tsx";

// The rows that the pin table and the pinned tiles stories share.
const PIN_ROWS: ComponentProps<typeof PinTable<string>>["rows"] = [
  {
    id: "tasks",
    name: "Tasks",
    icon: "list-task",
    type: "Tasks",
    href: "/grimoires",
    shows: "Open tasks",
    size: "4 tasks",
  },
  {
    id: "notes",
    name: "Field Notes",
    icon: "list-quick-note",
    type: "Notes",
    size: "8 notes",
  },
  {
    id: "dates",
    name: "Deadlines",
    icon: "list-date",
    type: "Dates",
    href: "/grimoires",
    size: "2 dates",
  },
];

export { PIN_ROWS };
