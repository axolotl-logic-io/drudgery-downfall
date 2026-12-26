import type { BrowserError } from "@/domain/features/analytics/error-report.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { browserErrorFacts } from "@/server/shared/analytics/error-facts.ts";
import { saveError } from "@/server/shared/analytics/save-error.ts";
import {
  browserName,
  deviceKind,
} from "@/shared/features/analytics/user-agent.ts";

interface Sender {
  readonly account: UserId | undefined;
  readonly userAgent: string;
  readonly at: Date;
}

async function saveBrowserErrors(
  errors: readonly BrowserError[],
  { account, userAgent, at }: Sender,
): Promise<void> {
  const browser = browserName(userAgent);
  const device = deviceKind(userAgent);
  await Promise.all(
    errors.map(({ name, message, stack, ...place }) =>
      saveError({
        ...place,
        source: "browser",
        at,
        account,
        browser,
        device,
        facts: browserErrorFacts({ name, message, stack }),
      }),
    ),
  );
}

export { saveBrowserErrors };
