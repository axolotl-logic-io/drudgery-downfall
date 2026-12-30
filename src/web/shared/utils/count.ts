const COUNT = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

function formatCount(count: number): string {
  return COUNT.format(count);
}

const AMOUNT = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

function formatAmount(amount: number): string {
  return AMOUNT.format(amount);
}

const TENTHS = new Intl.NumberFormat("en", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatTenths(amount: number): string {
  return TENTHS.format(amount);
}

export { formatAmount, formatCount, formatTenths };
