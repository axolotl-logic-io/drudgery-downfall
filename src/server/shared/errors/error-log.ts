import {
  type FailureLabel,
  printFailure,
} from "@/server/shared/errors/print-failure.ts";

function logFailure(
  label: FailureLabel,
  kind: string,
  operation: string,
  error: unknown,
): void {
  printFailure(label, kind, operation, error);
}

export { logFailure };
