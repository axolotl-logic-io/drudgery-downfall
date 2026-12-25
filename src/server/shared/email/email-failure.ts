type EmailProblem = "retryable" | "quota" | "configuration" | "our-bug";

class EmailError extends Error {
  readonly problem: EmailProblem;

  constructor(
    message: string,
    options: ErrorOptions & { readonly problem: EmailProblem },
  ) {
    super(message, options);
    this.name = "EmailError";
    this.problem = options.problem;
  }
}

export type { EmailProblem };
export { EmailError };
