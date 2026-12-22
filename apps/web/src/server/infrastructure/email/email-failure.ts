// Why an email wasn't sent, sorted by what to do about it, as Resend's
// error reference sorts its errors:
// - retryable: Resend or the network failed for now; asking again may work.
// - quota: the Resend account's daily or monthly sending quota is used up.
// - configuration: the API key or the sending domain is wrong in Resend or
//   in Vercel.
// - our-bug: the site sent a request Resend rejects, or misread its answer.
type EmailProblem = "retryable" | "quota" | "configuration" | "our-bug";

// A failure to send an email, with its problem. The message holds the
// status and error name Resend answered with, and never an address.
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
