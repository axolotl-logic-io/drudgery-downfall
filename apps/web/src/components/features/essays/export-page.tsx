"use client";

import { Tabs } from "@base-ui/react/tabs";
import {
  type ChangeEvent,
  type JSX,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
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
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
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

function selectPreview(preview: HTMLElement | null): void {
  const selection = globalThis.getSelection();
  if (preview === null || selection === null) {
    return;
  }
  preview.focus();
  const range = document.createRange();
  range.selectNodeContents(preview);
  selection.removeAllRanges();
  selection.addRange(range);
}

function ExportPage({ essay }: { readonly essay: EssayExport }): JSX.Element {
  const [format, setFormat] = useState<ExportFormat>("rich");
  const [headings, setHeadings] = useState(false);
  const switchId = useId();
  const [preparing, setPreparing] = useState(false);
  const show = useNotification();
  const requestRef = useRef(0);
  const previewRef = useRef<HTMLDivElement>(null);
  const blocks = useMemo(
    () => exportBlocks(essay, headings),
    [essay, headings],
  );
  const isCopy = format === "plain" || format === "rich";
  let extension: "md" | "docx" = "md";
  if (format === "word") {
    extension = "docx";
  }
  const filename = exportFilename(essay.title, extension);
  let action: string = COPY.copy;
  if (!isCopy) {
    action = COPY.download(filename);
  }
  if (preparing === true) {
    action = COPY.preparingDownload;
  }

  const resetFeedback = useCallback((): void => {
    requestRef.current += 1;
    setPreparing(false);
    show(undefined);
  }, [show]);

  const chooseFormat = useCallback(
    (value: unknown): void => {
      const next = FORMATS.find((item) => item === value);
      if (next !== undefined && next !== format) {
        resetFeedback();
        setFormat(next);
      }
    },
    [format, resetFeedback],
  );

  const chooseHeadings = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      resetFeedback();
      setHeadings(event.currentTarget.checked);
    },
    [resetFeedback],
  );

  const performExport = useCallback(async (): Promise<void> => {
    const attempt = requestRef.current + 1;
    requestRef.current = attempt;
    show(undefined);
    try {
      switch (format) {
        case "plain":
          await navigator.clipboard.writeText(exportPlain(blocks));
          break;
        case "rich":
          await navigator.clipboard.write([
            new ClipboardItem({
              "text/html": new Blob([exportHtml(blocks)], {
                type: "text/html",
              }),
              "text/plain": new Blob([exportPlain(blocks)], {
                type: "text/plain",
              }),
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
          return;
        default: {
          setPreparing(true);
          const { exportWord } = await import(
            "@/components/features/essays/export-word.ts"
          );
          const paper = await exportWord(blocks);
          if (requestRef.current === attempt) {
            saveDownload(paper, filename);
          }
          return;
        }
      }
      if (requestRef.current === attempt) {
        show(COPY.copied);
      }
    } catch {
      if (requestRef.current !== attempt) {
        return;
      }
      if (isCopy) {
        show(COPY.clipboardRefused, { error: true });
        selectPreview(previewRef.current);
      } else {
        show(COPY.downloadFailed, { error: true });
      }
    } finally {
      if (format === "word" && requestRef.current === attempt) {
        setPreparing(false);
      }
    }
  }, [blocks, filename, format, isCopy, show]);
  const exportNow = useCallback((): void => {
    reportAsyncEventFailure(performExport());
  }, [performExport]);

  return (
    <PageWorkspace inset="quest" as="article" gap={2} className="list-page">
      <Tabs.Root
        value={format}
        onValueChange={chooseFormat}
        className="flex min-w-0 flex-col gap-2"
      >
        <TabList aria-label={COPY.exportFormats} appearance="segmented">
          {FORMATS.map((name) => (
            <Tab appearance="segmented" key={name} value={name}>
              {COPY[name]}
            </Tab>
          ))}
        </TabList>
        <label
          className="flex min-h-target w-fit cursor-pointer items-center gap-2 font-action text-action-ink"
          htmlFor={switchId}
        >
          <Switch checked={headings} id={switchId} onChange={chooseHeadings} />
          {COPY.sectionHeadings}
        </label>
        {essay.omitted.length > 0 && (
          <Notice>{COPY.sectionsOmitted(essay.omitted)}</Notice>
        )}
        {FORMATS.map((name) => (
          <Tabs.Panel
            key={name}
            value={name}
            className="max-h-export-preview min-w-0 overflow-auto wrap-anywhere focus-visible:-outline-offset-2"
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
          <Button onClick={exportNow} busy={preparing} disabled={preparing}>
            {action}
          </Button>
        </div>
      </Tabs.Root>
    </PageWorkspace>
  );
}

export { ExportPage };
