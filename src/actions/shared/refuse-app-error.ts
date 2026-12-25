import { getTranslations } from "next-intl/server";
import { namedAppErrorCase } from "@/util/shared/app-error.ts";

// Next replaces an AppError thrown in a cached read with a plain Error that
// keeps only its digest.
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
    const t = await getTranslations();
    return refused(t(`problems.cases.${errorCase}`));
  }
}

export { refuseAppError };
