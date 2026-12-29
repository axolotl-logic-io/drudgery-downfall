interface PriorityRating {
  readonly rating: number;
  readonly deviation: number;
  readonly volatility: number;
}

const GLICKO_SCALE = 173.7178;
const SPREAD_FACTOR = 3;
const VOLATILITY_CHANGE = 0.75;
const TOLERANCE = 0.000_001;
const MAX_VOLATILITY = 0.1;
const MIN_RATING = 400;
const MAX_RATING_CHANGE = 700;
const MIN_DEVIATION = 45;
const MAX_DEVIATION = 500;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Step 5 of Glicko-2: a result far from the expected one raises volatility.
function volatilityAfter(
  volatility: number,
  uncertainty: number,
  surprise: number,
): number {
  const start = Math.log(volatility ** 2);
  function errorAt(guess: number): number {
    const square = Math.exp(guess);
    return (
      (square * (surprise - uncertainty - square)) /
        (2 * (uncertainty + square) ** 2) -
      (guess - start) / VOLATILITY_CHANGE ** 2
    );
  }
  let near = start;
  let far = start - VOLATILITY_CHANGE;
  if (surprise > uncertainty) {
    far = Math.log(surprise - uncertainty);
  } else {
    while (errorAt(far) < 0) {
      far -= VOLATILITY_CHANGE;
    }
  }
  let nearError = errorAt(near);
  let farError = errorAt(far);
  while (Math.abs(far - near) > TOLERANCE) {
    const guess = near + ((near - far) * nearError) / (farError - nearError);
    const error = errorAt(guess);
    if (error * farError <= 0) {
      near = far;
      nearError = farError;
    } else {
      nearError /= 2;
    }
    far = guess;
    farError = error;
  }
  return Math.min(MAX_VOLATILITY, Math.exp(near / 2));
}

// Glicko-2 with Lichess's limits. Lichess doesn't widen the deviation by the
// volatility after a game. This does, so an item with surprising results keeps
// moving until it settles.
function ratingAfter(
  { rating, deviation, volatility }: PriorityRating,
  opponent: PriorityRating,
  score: number,
): PriorityRating {
  const spread = deviation / GLICKO_SCALE;
  const weight =
    1 /
    Math.sqrt(
      1 + SPREAD_FACTOR * (opponent.deviation / GLICKO_SCALE / Math.PI) ** 2,
    );
  const expected =
    1 / (1 + Math.exp((weight * (opponent.rating - rating)) / GLICKO_SCALE));
  const variance = 1 / (weight ** 2 * expected * (1 - expected));
  const pull = weight * (score - expected);
  const newVolatility = volatilityAfter(
    volatility,
    spread ** 2 + variance,
    (variance * pull) ** 2,
  );
  const newSpread =
    1 / Math.sqrt(1 / (spread ** 2 + newVolatility ** 2) + 1 / variance);
  const change = GLICKO_SCALE * newSpread ** 2 * pull;
  return {
    rating: Math.max(
      MIN_RATING,
      rating + clamp(change, -MAX_RATING_CHANGE, MAX_RATING_CHANGE),
    ),
    deviation: clamp(GLICKO_SCALE * newSpread, MIN_DEVIATION, MAX_DEVIATION),
    volatility: newVolatility,
  };
}

export {
  GLICKO_SCALE,
  MAX_DEVIATION,
  MAX_RATING_CHANGE,
  MAX_VOLATILITY,
  MIN_DEVIATION,
  MIN_RATING,
  ratingAfter,
  TOLERANCE,
  VOLATILITY_CHANGE,
};
