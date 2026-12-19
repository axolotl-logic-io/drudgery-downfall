import { createContext } from "react";

// Attaches the notification to a target element and returns its cleanup.
type Mount = (element: HTMLDivElement | null) => (() => void) | undefined;
const MountContext = createContext<Mount | undefined>(undefined);
MountContext.displayName = "NotificationTarget";

export type { Mount };
export { MountContext };
