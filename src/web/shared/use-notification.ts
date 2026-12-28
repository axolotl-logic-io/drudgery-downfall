"use client";

import { createContext, type ReactNode, use, useCallback, useId } from "react";

interface NotificationOptions {
  readonly error?: boolean;
  readonly action?: {
    readonly label: string;
    readonly run: () => unknown;
  };
  readonly focus?: boolean;
}

type Show = (message: ReactNode, options?: NotificationOptions) => void;
type Publish = (owner: string, ...request: Parameters<Show>) => void;

const NotificationContext = createContext<Publish | undefined>(undefined);
NotificationContext.displayName = "Notification";

function useNotification(): Show {
  const publish = use(NotificationContext);
  const ownerId = useId();
  return useCallback(
    (message: ReactNode, options?: NotificationOptions): void => {
      publish?.(ownerId, message, options);
    },
    [ownerId, publish],
  );
}

export type { NotificationOptions, Publish };
export { NotificationContext, useNotification };
