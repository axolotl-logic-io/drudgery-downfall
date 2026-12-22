import { AppError } from "@/shared/errors/app-error.ts";

// Runs a Server Action's work, and answers with refused, given the message,
// when it throws an AppError. Anything else it throws passes through,
// redirect and notFound included.
async function refuseAppError<Result, Refused>(
  run: () => Promise<Result>,
  refused: (message: string) => Refused,
): Promise<Result | Refused> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AppError) {
      return refused(error.message);
    }
    throw error;
  }
}

export { refuseAppError };
