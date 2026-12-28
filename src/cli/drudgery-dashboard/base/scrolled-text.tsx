import { Box, type DOMElement, Text, useBoxMetrics } from "ink";
import { type JSX, useRef } from "react";
import { cleanLines } from "#src/cli/drudgery/base/clean-text.ts";
import { usePosition } from "./use-position.ts";

interface ScrolledTextProps {
  readonly text: string;
  readonly height: number;
}

/** Text that the arrow and page keys scroll. A stranger may have written it. */
function ScrolledText({ text, height }: ScrolledTextProps): JSX.Element {
  const contentRef = useRef<DOMElement>(null);
  const content = useBoxMetrics(contentRef);
  const top = usePosition({
    count: Math.max(0, content.height - height) + 1,
    page: height,
  });
  return (
    <Box
      contentOffsetY={top}
      flexDirection="column"
      height={height}
      overflow="hidden"
    >
      <Box flexDirection="column" flexShrink={0} ref={contentRef}>
        {/* A terminal moves a tab by a width that Ink can't know. */}
        <Text>{cleanLines(text).replaceAll("\t", "  ")}</Text>
      </Box>
    </Box>
  );
}

export { ScrolledText };
