const COUNT = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

function formatCount(count: number): string {
  return COUNT.format(count);
}

const AMOUNT = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

function formatAmount(amount: number): string {
  return AMOUNT.format(amount);
}

export { formatAmount, formatCount };
