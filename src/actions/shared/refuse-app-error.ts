import { namedAppErrorCase, userMessage } from "@/util/shared/app-error.ts";

// Runs a Server Action's work, and answers with refused, given the message,
// when it throws an AppError, or the plain Error that Next makes of one thrown
// in a cached read, which keeps only its digest. Anything else it throws passes
// through, redirect and notFound included. Every Server Action that answers its
// caller runs its work through this, so a failure such as an unreachable
// database reads the same everywhere. queryFailed is the message of a failed
// query, and says what the action couldn't do, because the user may have left
// the page by then.
async function refuseAppError<Result, Refused>(
  run: () => Promise<Result>,
  refused: (message: string) => Refused,
  queryFailed: string,
): Promise<Result | Refused> {
  try {
    return await run();
  } catch (error) {
    const errorCase =
      error instanceof Error && "digest" in error
        ? namedAppErrorCase(error.digest)
        : undefined;
    if (errorCase === undefined) {
      throw error;
    }
    if (errorCase === "database-query-failed") {
      return refused(queryFailed);
    }
    return refused(userMessage(errorCase));
  }
}

export { refuseAppError };
