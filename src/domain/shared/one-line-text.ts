const LINE_BREAK = /[\r\n\u2028\u2029]/u;

function isWithinLength(text: string, max: number): boolean {
  return text.length <= max;
}

export { isWithinLength, LINE_BREAK };
