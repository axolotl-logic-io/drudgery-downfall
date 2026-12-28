import { Box, Text } from "ink";
import type { JSX } from "react";

interface ChosenRowsProps {
  readonly heading: string;
  readonly rows: readonly string[];
  readonly chosen: number;
  /** How many rows fit under the heading. */
  readonly height: number;
}

function firstShown(chosen: number, count: number, height: number): number {
  const centered = chosen - Math.floor(height / 2);
  return Math.max(0, Math.min(centered, count - height));
}

/** Shows the part of a list around the chosen row. */
function ChosenRows({
  heading,
  rows,
  chosen,
  height,
}: ChosenRowsProps): JSX.Element {
  const first = firstShown(chosen, rows.length, height);
  return (
    <Box flexDirection="column">
      <Text bold={true} wrap="truncate">{`  ${heading}`}</Text>
      {rows.slice(first, first + height).map((row, index) => {
        const place = first + index;
        const isChosen = place === chosen;
        return (
          <Text inverse={isChosen} key={place} wrap="truncate">
            {`${isChosen ? "›" : " "} ${row}`}
          </Text>
        );
      })}
    </Box>
  );
}

export { ChosenRows };
