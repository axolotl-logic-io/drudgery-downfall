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
import {
  type ExportBlock,
  exportBlocks,
  exportFilename,
  exportHtml,
  exportMarkdown,
  exportPlain,
} from "@/client/features/essays/export-formats.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { Tab, TabList } from "@/client/shared/ui/tabs.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { EssayExport } from "@/shared/domain/essays/essay-export.ts";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import { essayPath } from "@/shared/presentation/essays/paragraph.ts";
import { BackLink } from "@/shared/presentation/ui/back-link.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";
import { Switch } from "@/shared/presentation/ui/switch.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";

type Format = "rich" | "plain" | "markdown" | "word";
const FORMATS: readonly Format[] = ["rich", "plain", "markdown", "word"];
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

const DOWNLOAD_URL_LIFETIME_MS = 1000;
const SECTION_INDENT = [
  "",
  "",
  "ps-[min(0.25in,25%)]",
  "ps-[min(0.5in,25%)]",
  "ps-[min(0.75in,25%)]",
  "ps-[min(1.0in,25%)]",
  "ps-[min(1.25in,25%)]",
];
const RICH_INDENT = ["", "", "ps-3", "ps-6", "ps-9", "ps-12", "ps-15"];
const PREVIEW_SURFACE =
  "rounded-control border border-line bg-field text-foreground";
const WORD_SHEET = `${PREVIEW_SURFACE} whitespace-pre-wrap p-export-paper font-export-serif text-export-word not-first:mt-3`;

function previewAppearance(format: Format): string {
  if (format === "word") {
    return "";
  }
  return `${PREVIEW_SURFACE} px-4 py-3`;
}

function previewBlock(
  { key, kind, depth, runs }: ExportBlock,
  word: boolean,
): JSX.Element {
  let layout: string | undefined;
  if (!word) {
    if (kind !== "section" || depth < 2) {
      layout = undefined;
    } else {
      layout = RICH_INDENT[Math.min(depth, RICH_INDENT.length - 1)];
    }
  } else if (kind === "section") {
    layout = `italic ${SECTION_INDENT[Math.min(depth, SECTION_INDENT.length - 1)] ?? ""}`;
  } else if (kind === "title" || kind === "works-cited") {
    layout = "text-center";
  } else if (kind === "paragraph") {
    layout = "indent-export-text";
  } else {
    layout = "ps-export-hanging indent-export-hanging";
  }
  let offset = 0;
  return (
    <p key={key} data-kind={kind} className={layout}>
      {runs.map(({ text, italic }) => {
        const from = offset;
        offset += text.length;
        if (italic) {
          return <i key={from}>{text}</i>;
        }
        return <span key={from}>{text}</span>;
      })}
    </p>
  );
}

function WordPreview({
  blocks,
}: {
  readonly blocks: readonly ExportBlock[];
}): JSX.Element {
  const works = blocks.findIndex(({ kind }) => kind === "works-cited");
  if (works === -1) {
    return (
      <div className={WORD_SHEET}>
        {blocks.map((block) => previewBlock(block, true))}
      </div>
    );
  }
  return (
    <>
      <div className={WORD_SHEET}>
        {blocks.slice(0, works).map((block) => previewBlock(block, true))}
      </div>
      <div className={WORD_SHEET}>
        {blocks.slice(works).map((block) => previewBlock(block, true))}
      </div>
    </>
  );
}

function ExportPage({
  address,
  essay,
}: {
  readonly address: EssayAddress;
  readonly essay: EssayExport;
}): JSX.Element {
  const [format, setFormat] = useState<Format>("rich");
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
            "@/client/features/essays/export-word.ts"
          );
          saveDownload(await exportWord(blocks), filename);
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
    <PageWorkspace
      inset="quest"
      as="article"
      flow="grid gap-2"
      className="list-page"
    >
      <header>
        <BackLink href={essayPath(address)}>{essay.title}</BackLink>
        <Heading size="folio">{COPY.export}</Heading>
      </header>
      <Tabs.Root
        value={format}
        onValueChange={chooseFormat}
        className="grid min-w-0 gap-2"
      >
        <TabList aria-label={COPY.exportFormats} appearance="segmented">
          {FORMATS.map((name) => (
            <Tab
              appearance="segmented"
              className="text-export-tab"
              key={name}
              value={name}
            >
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
            className="wrap-anywhere max-h-export-preview min-w-0 overflow-auto focus-visible:outline-offset-export-preview"
          >
            {format === name && (
              <div
                ref={previewRef}
                tabIndex={-1}
                className={`wrap-anywhere min-w-0 ${previewAppearance(name)}`}
                data-format={name}
              >
                {name === "rich" && (
                  <div data-rich-export-preview="">
                    {blocks.map((block) => previewBlock(block, false))}
                  </div>
                )}
                {name === "plain" && (
                  <pre className="m-0 whitespace-pre-wrap font-inherit">
                    {exportPlain(blocks)}
                  </pre>
                )}
                {name === "markdown" && (
                  <pre className="m-0 whitespace-pre-wrap font-export-mono text-sm leading-export-code">
                    {exportMarkdown(blocks)}
                  </pre>
                )}
                {name === "word" && <WordPreview blocks={blocks} />}
              </div>
            )}
          </Tabs.Panel>
        ))}
        <div className="grid border-line border-t bg-surface p-2">
          <Button onClick={exportNow} busy={preparing} disabled={preparing}>
            {action}
          </Button>
        </div>
      </Tabs.Root>
    </PageWorkspace>
  );
}

export { ExportPage };
