import type { JSX, ReactNode } from "react";
import { Panel } from "@/components/base/panel.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";

function ProblemPanel({
  heading,
  as = "h1",
  message,
  announce = false,
  flush = false,
  settling,
  children,
}: {
  readonly heading: string;
  readonly as?: "h1" | "h2";
  readonly message: string;
  readonly announce?: boolean;
  readonly flush?: boolean;
  readonly settling?: "" | undefined;
  readonly children?: ReactNode;
}): JSX.Element {
  const role: "alert" | undefined = announce === true ? "alert" : undefined;
  const words = (
    <Stack align="start" gap={4} data-settling={settling}>
      <Heading as={as} size="page">
        {heading}
      </Heading>
      <p role={role}>{message}</p>
      {children}
    </Stack>
  );
  return flush === true ? words : <Panel variant="feature">{words}</Panel>;
}

export { ProblemPanel };
