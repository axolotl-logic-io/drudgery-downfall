import { unstable_rethrow } from "next/navigation";

async function attempt<Result>(
  send: () => Promise<Result>,
  onThrow?: () => void,
): Promise<Result | "failed"> {
  try {
    return await send();
  } catch (error) {
    onThrow?.();
    unstable_rethrow(error);
    return "failed";
  }
}

export { attempt };
