/** Stops a command that was typed wrong. */
class CommandInputError extends Error {
  override readonly name = "CommandInputError";
}

export { CommandInputError };
