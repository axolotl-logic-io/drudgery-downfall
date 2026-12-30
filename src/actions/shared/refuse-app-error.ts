import { getTranslations } from "next-intl/server";
import { appErrorCaseOf } from "@/shared/app-error.ts";

async function refuseAppError<Result, Refused>(
  run: () => Promise<Result>,
  refused: (message: string) => Refused,
  queryFailed: string,
): Promise<Result | Refused> {
  try {
    return await run();
  } catch (error) {
    const errorCase = appErrorCaseOf(error);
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
