const COUNT = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

function formatCount(count: number): string {
  return COUNT.format(count);
}

function unitFor(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

function formatQuantity(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${formatCount(count)} ${unitFor(count, singular, plural)}`;
}

function characterLimit(max: number): string {
  return `Up to ${formatCount(max)} characters.`;
}

const AMOUNT = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

function formatAmount(amount: number): string {
  return AMOUNT.format(amount);
}

export { characterLimit, formatAmount, formatCount, formatQuantity, unitFor };
