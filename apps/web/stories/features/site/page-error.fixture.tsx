import type { ComponentProps, JSX } from "react";
import { PageError } from "@/client/features/site/page-error.tsx";

const ERROR_CASE = "database-unreachable";
const UNRECOGNISED_FAILURE = Object.assign(new Error("failed"), {
  digest: "unknown",
});

function pageErrorFixture(args: ComponentProps<typeof PageError>): JSX.Element {
  return <PageError {...args} />;
}

export { ERROR_CASE, pageErrorFixture, UNRECOGNISED_FAILURE };
