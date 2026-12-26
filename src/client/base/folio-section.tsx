import type { ComponentProps, JSX } from "react";
import { Stack } from "@/client/base/stack.tsx";

function FolioSection(props: ComponentProps<"section">): JSX.Element {
  return <Stack {...props} as="section" gap={2} />;
}

export { FolioSection };
