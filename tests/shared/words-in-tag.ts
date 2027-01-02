/** The words between a tag in a message's raw text, such as those of its link or button. */
function wordsInTag(message: string, tag: string): string {
  const words = message.split(`<${tag}>`)[1]?.split(`</${tag}>`)[0];
  if (words === undefined) throw new Error(`The message has no <${tag}>: ${message}`);

  return words;
}

export { wordsInTag };
