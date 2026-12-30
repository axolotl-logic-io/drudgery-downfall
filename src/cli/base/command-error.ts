/** Stops a command. The message is for the person who ran it. */
class CommandError extends Error {
  override readonly name = "CommandError";
}

export { CommandError };
