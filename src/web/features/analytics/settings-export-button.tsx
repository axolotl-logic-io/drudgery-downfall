"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { systemNow } from "@/shared/clock.ts";
import { ANALYTICS_EXPORT_PATH } from "@/shared/constants/analytics.ts";
import { EXPORT_ALL_PATH } from "@/shared/constants/export-file.ts";
import { exportFileName } from "@/shared/export-file-name.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useFieldIds } from "@/web/base/use-field-ids.ts";
import {
  downloadExport,
  type ExportResult,
} from "@/web/features/analytics/settings-export-download.ts";
import { useActionStart, useNotification } from "@/web/shared/use-notification.ts";

const RESULTS = {
  exported: "analytics.exported",
  limited: "analytics.exportLimited",
  busy: "analytics.exportBusy",
  failed: "analytics.exportFailed",
} as const satisfies Record<ExportResult, string>;

const BYTES_PER_TENTH_MB = 100_000;
const TENTHS = 10;

function megabytesOf(bytes: number): number {
  return Math.round(bytes / BYTES_PER_TENTH_MB) / TENTHS;
}

function ExportButton({ isEveryone = false }: { readonly isEveryone?: boolean }): JSX.Element {
  const t = useTranslations();
  const notify = useNotification();
  const startAction = useActionStart();
  const [progress, setProgress] = useState<string | undefined>();
  const label = isEveryone ? t("analytics.exportAllButton") : t("analytics.exportButton");
  const hint = isEveryone ? t("analytics.exportAllHint") : t("analytics.exportHint");
  const { hintId, wiring } = useFieldIds({ hint });

  async function download(): Promise<void> {
    startAction();
    setProgress(t("analytics.exporting"));
    const result = await downloadExport(
      isEveryone ? EXPORT_ALL_PATH : ANALYTICS_EXPORT_PATH,
      exportFileName("analytics", isEveryone, systemNow()),
      (bytes: number): void => {
        setProgress(t("analytics.exportProgress", { megabytes: megabytesOf(bytes) }));
      },
    );
    setProgress(undefined);
    notify(t(RESULTS[result]), { error: result !== "exported" });
  }

  function startDownload(): void {
    reportAsyncEventFailure(download());
  }

  return (
    <Stack gap={2}>
      <div className="flex items-center gap-3">
        <Button
          {...wiring}
          busy={progress !== undefined}
          className="shrink-0"
          onClick={startDownload}
          variant="secondary"
        >
          {label}
        </Button>
        {/* The text stays within the button's height, so it moves nothing. */}
        <span className="min-w-0 text-sm/tight text-muted" role="status">
          {progress}
        </span>
      </div>
      <FieldHint id={hintId}>{hint}</FieldHint>
    </Stack>
  );
}

export { ExportButton };
