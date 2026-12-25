import type { MockInstance } from "vitest";

interface HeldAction<Args extends unknown[], Result> {
  called: Promise<Args>;
  answer: (result: Result) => void;
}

function holdAction<Args extends unknown[], Result>(
  action: MockInstance<(...args: Args) => Promise<Result>>,
): HeldAction<Args, Result> {
  const called = Promise.withResolvers<Args>();
  const reply = Promise.withResolvers<Result>();
  action.mockImplementationOnce((...args: Args): Promise<Result> => {
    called.resolve(args);
    return reply.promise;
  });
  return { called: called.promise, answer: reply.resolve };
}

export { holdAction };
