import { unstable_rethrow } from "next/navigation";

// What a request gives, or "failed" when nothing comes, such as when the
// connection drops. onThrow runs before an error that Next handles, such as a
// redirect to sign in, passes through.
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
