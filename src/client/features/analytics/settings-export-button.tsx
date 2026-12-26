"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { Button } from "@/client/base/button.tsx";
import { FieldHint } from "@/client/base/field-hint.tsx";
import { FormStatus } from "@/client/base/form-message.tsx";
import { Stack } from "@/client/base/stack.tsx";
import {
  downloadExport,
  type ExportResult,
} from "@/client/features/analytics/settings-export-download.ts";
import { useFieldIds } from "@/client/shared/use-field-ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { systemNow } from "@/shared/clock.ts";
import { ANALYTICS_EXPORT_PATH } from "@/shared/constants/analytics.ts";
import { EXPORT_ALL_PATH } from "@/shared/constants/export-file.ts";
import { exportFileName } from "@/shared/features/analytics/export-file-name.ts";

type ExportState =
  | { readonly kind: "idle" | "preparing" | ExportResult }
  | { readonly kind: "downloading"; readonly bytes: number };

const ERRORS: ReadonlySet<ExportState["kind"]> = new Set([
  "busy",
  "failed",
  "limited",
]);

const BYTES_PER_TENTH_MB = 100_000;
const TENTHS = 10;

function megabytesOf(bytes: number): number {
  return Math.round(bytes / BYTES_PER_TENTH_MB) / TENTHS;
}

function statusOf(t: Translate, state: ExportState): string | undefined {
  switch (state.kind) {
    case "idle":
      return undefined;
    case "preparing":
      return t("analytics.exporting");
    case "downloading":
      return t("analytics.exportProgress", {
        megabytes: megabytesOf(state.bytes),
      });
    case "exported":
      return t("analytics.exported");
    case "limited":
      return t("analytics.exportLimited");
    case "busy":
      return t("analytics.exportBusy");
    case "failed":
      return t("analytics.exportFailed");
    default:
      return state satisfies never;
  }
}

function ExportButton({
  isEveryone = false,
}: {
  readonly isEveryone?: boolean;
}): JSX.Element {
  const t = useTranslations();
  const [state, setState] = useState<ExportState>({ kind: "idle" });
  const label = isEveryone
    ? t("analytics.exportAllButton")
    : t("analytics.exportButton");
  const hint = isEveryone
    ? t("analytics.exportAllHint")
    : t("analytics.exportHint");
  const { hintId, wiring } = useFieldIds({ hint });
  const isBusy = state.kind === "preparing" || state.kind === "downloading";

  async function download(): Promise<void> {
    setState({ kind: "preparing" });
    const result = await downloadExport(
      isEveryone ? EXPORT_ALL_PATH : ANALYTICS_EXPORT_PATH,
      exportFileName(isEveryone, systemNow()),
      (bytes: number): void => {
        setState({ kind: "downloading", bytes });
      },
    );
    setState({ kind: result });
  }

  function startDownload(): void {
    reportAsyncEventFailure(download());
  }

  return (
    <Stack gap={2}>
      <div>
        <Button
          {...wiring}
          busy={isBusy}
          onClick={startDownload}
          variant="secondary"
        >
          {label}
        </Button>
      </div>
      <FieldHint id={hintId}>{hint}</FieldHint>
      <FormStatus
        error={ERRORS.has(state.kind)}
        icon={isBusy ? "hourglass" : "check"}
      >
        {statusOf(t, state)}
      </FormStatus>
    </Stack>
  );
}

export { ExportButton };
