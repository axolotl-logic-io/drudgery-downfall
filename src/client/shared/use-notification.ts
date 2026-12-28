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
/** Closes the open notification, and returns whether this is still the newest action. */
type StartAction = () => () => boolean;

interface Notifications {
  readonly publish: Publish;
  readonly startAction: StartAction;
}

const NotificationContext = createContext<Notifications | undefined>(undefined);
NotificationContext.displayName = "Notification";

function useNotification(): Show {
  const publish = use(NotificationContext)?.publish;
  const ownerId = useId();
  return useCallback(
    (message: ReactNode, options?: NotificationOptions): void => {
      publish?.(ownerId, message, options);
    },
    [ownerId, publish],
  );
}

function startUnseen(): () => boolean {
  return () => true;
}

function useActionStart(): StartAction {
  return use(NotificationContext)?.startAction ?? startUnseen;
}

export type { NotificationOptions, Notifications, Publish, StartAction };
export { NotificationContext, useActionStart, useNotification };
