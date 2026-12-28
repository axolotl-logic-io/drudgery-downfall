import { useApp } from "ink";
import { useEffect, useState } from "react";
import { CommandError } from "#src/cli/drudgery/base/command.ts";

const REFRESH_MS = 60_000;

interface Reading {
  readonly signal: AbortSignal;
}

interface Settled<Asked, Value> {
  readonly asked: Asked;
  readonly attempt: number;
  readonly value: Value | undefined;
  readonly problem: string | undefined;
}

interface Answer<Value> {
  /** The latest answer, which stays during a refresh. */
  readonly value: Value | undefined;
  readonly problem: string | undefined;
  readonly isLoading: boolean;
  readonly refresh: () => void;
}

/**
 * Reads an answer, and reads it again every minute. Give the same `read` and
 * `asked` objects on each render, because a new one starts over.
 */
function useAnswer<Asked, Value>(
  read: (asked: Asked, reading: Reading) => Promise<Value>,
  asked: Asked,
): Answer<Value> {
  const { exit } = useApp();
  const [attempt, setAttempt] = useState<number>(0);
  const [settled, setSettled] = useState<Settled<Asked, Value> | undefined>(
    undefined,
  );

  useEffect(() => {
    const stop = new AbortController();
    read(asked, { signal: stop.signal }).then(
      (value: Value) => {
        if (!stop.signal.aborted) {
          setSettled({ asked, attempt, value, problem: undefined });
        }
      },
      (error: unknown) => {
        if (stop.signal.aborted) {
          return;
        }
        if (error instanceof CommandError) {
          setSettled((before) => ({
            asked,
            attempt,
            value: before?.asked === asked ? before.value : undefined,
            problem: error.message,
          }));
        } else {
          exit(error instanceof Error ? error : new Error(String(error)));
        }
      },
    );
    return (): void => {
      stop.abort();
    };
  }, [asked, attempt, exit, read]);

  useEffect(() => {
    const next = setTimeout(() => {
      if (settled !== undefined) {
        setAttempt(settled.attempt + 1);
      }
    }, REFRESH_MS);
    return (): void => {
      clearTimeout(next);
    };
  }, [settled]);

  const current = settled?.asked === asked ? settled : undefined;
  const isLoading = current?.attempt !== attempt;
  return {
    value: current?.value,
    problem: current?.problem,
    isLoading,
    refresh: (): void => {
      if (!isLoading) {
        setAttempt(attempt + 1);
      }
    },
  };
}

export type { Reading };
export { useAnswer };
