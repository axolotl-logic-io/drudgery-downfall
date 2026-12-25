"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, useId, useRef, useState } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { Switch } from "@/components/base/switch.tsx";
import { Tab, TabList } from "@/components/base/tabs.tsx";
import {
  type ExportFormat,
  exportBlocks,
  exportFilename,
  exportHtml,
  exportMarkdown,
  exportPlain,
} from "@/components/features/essays/export-formats.ts";
import { ExportPreview } from "@/components/features/essays/export-preview.tsx";
import type { EssayExport } from "@/domain/features/essays/essay-export.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

const FORMATS: readonly ExportFormat[] = ["rich", "plain", "markdown", "word"];
const DOWNLOAD_URL_LIFETIME_MS = 1000;

function saveDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  globalThis.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, DOWNLOAD_URL_LIFETIME_MS);
}

function selectPreview(preview: HTMLElement): void {
  const selection = globalThis.getSelection();
  if (selection === null) {
    return;
  }
  preview.focus();
  const range = document.createRange();
  range.selectNodeContents(preview);
  selection.removeAllRanges();
  selection.addRange(range);
}

async function runExport(
  format: ExportFormat,
  blocks: ReturnType<typeof exportBlocks>,
  filename: string,
  isWanted: () => boolean,
): Promise<void> {
  switch (format) {
    case "plain":
      await navigator.clipboard.writeText(exportPlain(blocks));
      break;
    case "rich":
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([exportHtml(blocks)], { type: "text/html" }),
          "text/plain": new Blob([exportPlain(blocks)], { type: "text/plain" }),
        }),
      ]);
      break;
    case "markdown":
      saveDownload(
        new Blob([exportMarkdown(blocks)], {
          type: "text/markdown;charset=utf-8",
        }),
        filename,
      );
      break;
    case "word": {
      const { exportWord } = await import(
        "@/components/features/essays/export-word.ts"
      );
      const paper = await exportWord(blocks);
      if (isWanted()) {
        saveDownload(paper, filename);
      }
      break;
    }
    default:
      format satisfies never;
  }
}

function ExportPage({ essay }: { readonly essay: EssayExport }): JSX.Element {
  const t = useTranslations();
  const [format, setFormat] = useState<ExportFormat>("rich");
  const [headings, setHeadings] = useState(false);
  const switchId = useId();
  const [preparing, setPreparing] = useState(false);
  const show = useNotification();
  const requestRef = useRef(0);
  const previewRef = useRef<HTMLDivElement>(null);
  const blocks = exportBlocks(t, essay, headings);
  const isCopy = format === "plain" || format === "rich";
  const extension: "md" | "docx" = format === "word" ? "docx" : "md";
  const filename = exportFilename(essay.title, extension);
  let action: string = t("essay.copy");
  if (!isCopy) {
    action = t("essay.download", { filename });
  }
  if (preparing === true) {
    action = t("essay.preparingDownload");
  }

  function resetFeedback(): void {
    requestRef.current += 1;
    setPreparing(false);
    show(undefined);
  }

  function chooseFormat(value: unknown): void {
    const next = FORMATS.find((item) => item === value);
    if (next !== undefined && next !== format) {
      resetFeedback();
      setFormat(next);
    }
  }

  function chooseHeadings(event: ChangeEvent<HTMLInputElement>): void {
    resetFeedback();
    setHeadings(event.currentTarget.checked);
  }

  async function performExport(): Promise<void> {
    const attempt = requestRef.current + 1;
    requestRef.current = attempt;
    show(undefined);
    setPreparing(format === "word");
    let hasFailed = false;
    try {
      await runExport(
        format,
        blocks,
        filename,
        () => requestRef.current === attempt,
      );
    } catch {
      hasFailed = true;
    }
    if (requestRef.current !== attempt) {
      return;
    }
    setPreparing(false);
    if (!hasFailed) {
      show(isCopy ? t("essay.copied") : undefined);
    } else if (!isCopy) {
      show(t("essay.downloadFailed"), { error: true });
    } else if (previewRef.current !== null) {
      show(t("essay.clipboardRefused"), { error: true });
      selectPreview(previewRef.current);
    }
  }
  function exportNow(): void {
    reportAsyncEventFailure(performExport());
  }

  return (
    <PageWorkspace inset="padded" as="article" gap={2}>
      <Tabs.Root
        value={format}
        onValueChange={chooseFormat}
        className="flex min-w-0 flex-col gap-2"
      >
        <TabList aria-label={t("essay.exportFormats")} variant="segmented">
          {FORMATS.map((name) => (
            <Tab variant="segmented" key={name} value={name}>
              {t(`essay.${name}`)}
            </Tab>
          ))}
        </TabList>
        <label
          className="flex min-h-target w-fit cursor-pointer items-center gap-2 font-action text-action-ink"
          htmlFor={switchId}
        >
          <Switch checked={headings} id={switchId} onChange={chooseHeadings} />
          {t("essay.sectionHeadings")}
        </label>
        {essay.omitted.length > 0 && (
          <Notice>
            {t("essay.sectionsOmitted", { names: essay.omitted.join(", ") })}
          </Notice>
        )}
        {FORMATS.map((name) => (
          <Tabs.Panel
            key={name}
            value={name}
            className="max-h-export-preview min-w-0 overflow-auto wrap-anywhere focus-visible:-outline-offset-(--focus-offset)"
          >
            {format === name && (
              <ExportPreview
                blocks={blocks}
                format={name}
                previewRef={previewRef}
              />
            )}
          </Tabs.Panel>
        ))}
        <div className="grid border-t border-line bg-surface p-2">
          <Button onClick={exportNow} busy={preparing}>
            {action}
          </Button>
        </div>
      </Tabs.Root>
    </PageWorkspace>
  );
}

export { ExportPage };
