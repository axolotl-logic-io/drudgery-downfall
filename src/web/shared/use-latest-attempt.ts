"use client";

import { useCallback, useRef } from "react";

/** Starts an attempt, and returns whether it is still the latest one. */
type StartAttempt = () => () => boolean;

/**
 * Lets only the latest of several attempts show its result. Starting an attempt
 * ends the one before it, so a component can also start one only to end another.
 */
function useLatestAttempt(): StartAttempt {
  const latestRef = useRef<symbol>(undefined);
  return useCallback<StartAttempt>(() => {
    const attempt = Symbol("attempt");
    latestRef.current = attempt;
    return (): boolean => latestRef.current === attempt;
  }, []);
}

export { useLatestAttempt };
