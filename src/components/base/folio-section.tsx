import type { ComponentProps, JSX } from "react";
import { Stack } from "@/components/base/stack.tsx";

function FolioSection(props: ComponentProps<"section">): JSX.Element {
  return <Stack {...props} as="section" gap={2} />;
}

export { FolioSection };
