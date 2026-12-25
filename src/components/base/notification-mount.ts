import { createContext } from "react";

type Mount = (element: HTMLDivElement | null) => (() => void) | undefined;
const MountContext = createContext<Mount | undefined>(undefined);
MountContext.displayName = "NotificationTarget";

export type { Mount };
export { MountContext };
