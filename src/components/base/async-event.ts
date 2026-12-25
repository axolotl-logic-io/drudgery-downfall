function reportAsyncEventFailure(work: Promise<unknown> | undefined): void {
  work?.catch((error: unknown) => {
    globalThis.reportError(error);
  });
}

export { reportAsyncEventFailure };
