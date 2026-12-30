const PRIORITY_RESULTS = ["win", "draw", "loss"] as const;

const NEW_PRIORITY = {
  rating: 1500,
  deviation: 500,
  volatility: 0.09,
} as const;

// A new item gets this certain after about four comparisons.
const SETTLED_DEVIATION = 200;

export { NEW_PRIORITY, PRIORITY_RESULTS, SETTLED_DEVIATION };
