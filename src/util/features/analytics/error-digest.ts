import type { AppErrorCase } from "@/domain/shared/app-error.ts";
import { namedAppErrorCase } from "@/util/shared/app-error.ts";

function digestOf(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string"
  ) {
    return error.digest;
  }
  return undefined;
}

// An AppError that leaves a cached read becomes a plain error, but it keeps its
// digest, which is its case.
function appErrorCaseOf(error: unknown): AppErrorCase | undefined {
  return namedAppErrorCase(digestOf(error));
}

export { appErrorCaseOf, digestOf };
